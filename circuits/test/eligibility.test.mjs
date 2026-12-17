// Eligibility circuit tests: `npm run zk:test`.
// Every negative case puts the credential in the issuer tree so that only the
// constraint under test can fail.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { issuerTree } from "../../scripts/issuer-tree.mjs";
import { buildInput, prove, verify } from "../../scripts/lib/prove.mjs";
import { policyId, nullifier } from "../../scripts/lib/credential.mjs";

const VK = JSON.parse(readFileSync(new URL("../keys/verification_key.json", import.meta.url)));
const WALLET = "GCL3AFJBOUJM6I5GNJZ2CAPY2SSINB7577J2TVANGEFIQJCZDXVKQ3UB";
const POLICY = { maxBirthYear: 2008, jurisdictions: [566, 826, 276], minTier: 2 };
const EXP = 1830000000;
const base = { jurisdiction: 566, tier: 2, credentialExpiry: EXP };
const CREDS = [
  { id: "ok", birthYear: 2008, ...base, credentialSecret: "101" }, // exactly old enough
  { id: "underage", birthYear: 2009, ...base, credentialSecret: "102" }, // one year short
  { id: "jurisdiction", birthYear: 1990, ...base, jurisdiction: 840, credentialSecret: "103" },
  { id: "tier", birthYear: 1990, ...base, tier: 1, credentialSecret: "104" },
];
let tree;
const cred = (id) => CREDS.find((c) => c.id === id);

before(async () => {
  tree = await issuerTree(CREDS);
});
after(async () => {
  // snarkjs keeps a worker pool alive; terminate it so the test process can exit.
  await globalThis.curve_bn128?.terminate();
});

async function inputFor(id, overrides = {}) {
  return buildInput({
    credential: cred(id),
    issuerPath: tree.credentials[id],
    issuerRoot: tree.root,
    policy: POLICY,
    wallet: WALLET,
    expiry: EXP - 1000,
    ...overrides,
  });
}

/** A failing constraint makes witness generation throw, so no proof exists. */
async function assertNoProof(input) {
  await assert.rejects(prove(input), /Assert Failed|Error in template/);
}

test("eligible user proves, and the proof verifies", async () => {
  const t0 = performance.now();
  const { proof, publicSignals } = await prove(await inputFor("ok"));
  console.log(`  proving time: ${Math.round(performance.now() - t0)} ms`);
  assert.equal(publicSignals.length, 5);
  assert.equal(publicSignals[4], tree.root);
  assert.ok(await verify(VK, publicSignals, proof));
});

test("underage by one year fails", async () => {
  await assertNoProof(await inputFor("underage"));
});

test("jurisdiction not in the allowed set fails", async () => {
  await assertNoProof(await inputFor("jurisdiction"));
});

test("tier below minimum fails", async () => {
  await assertNoProof(await inputFor("tier"));
});

test("wrong Merkle path fails", async () => {
  const input = await inputFor("ok");
  input.issuerPathElements[3] = "12345";
  await assertNoProof(input);
});

test("credential the issuer never approved fails", async () => {
  const forged = { birthYear: 1980, ...base, tier: 9, credentialSecret: "999" };
  const input = await buildInput({
    credential: forged,
    issuerPath: tree.credentials.ok, // a real path, but for a different leaf
    issuerRoot: tree.root,
    policy: POLICY,
    wallet: WALLET,
    expiry: EXP - 1000,
  });
  await assertNoProof(input);
});

test("pass expiry after credential expiry fails", async () => {
  await assertNoProof(await inputFor("ok", { expiry: EXP + 1 }));
});

test("prover-chosen policyId or nullifier fails", async () => {
  const a = await inputFor("ok");
  a.policyId = "1";
  await assertNoProof(a);
  const b = await inputFor("ok");
  b.nullifier = "1";
  await assertNoProof(b);
});

test("tampered public inputs do not verify", async () => {
  const { proof, publicSignals } = await prove(await inputFor("ok"));
  for (const i of [0, 1, 2, 3, 4]) {
    const tampered = [...publicSignals];
    tampered[i] = String(BigInt(tampered[i]) + 1n);
    assert.equal(await verify(VK, tampered, proof), false, `public input ${i}`);
  }
});

test("nullifier: same credential and policy repeat, different policies differ", async () => {
  const secret = cred("ok").credentialSecret;
  const p1 = await policyId(POLICY);
  const p2 = await policyId({ ...POLICY, minTier: 1 });
  assert.equal(await nullifier(secret, p1), await nullifier(secret, p1));
  assert.notEqual(await nullifier(secret, p1), await nullifier(secret, p2));

  const s1 = (await prove(await inputFor("ok"))).publicSignals;
  const s1again = (await prove(await inputFor("ok"))).publicSignals;
  const s2 = (await prove(await inputFor("ok", { policy: { ...POLICY, minTier: 1 } }))).publicSignals;
  assert.equal(s1[2], s1again[2]);
  assert.notEqual(s1[2], s2[2]);
  assert.equal(s1[2], String(await nullifier(secret, p1)));
});
