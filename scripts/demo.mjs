#!/usr/bin/env node
// End-to-end Munis demo on testnet (`npm run demo`). Reads deployments/testnet.json
// (from scripts/deploy.sh).
//
//  1. Two fresh wallets, A and B (funded by friendbot).
//  2. The mock issuer approves a credential for A's holder. The holder keeps the secret and
//     gives the issuer only Poseidon(secret). The issuer builds the tree and publishes the root.
//  3. A proves eligibility in Node (Groth16) and submits the proof: munis_registry.prove.
//  4. The issuer (token manager) mints MTB to A; A deposits into the pool.
//  5. B has no pass: minting MTB to B and A sending MTB to B are both rejected by the token.
//  6. A renews: same credential and wallet, later expiry. Replaying the first proof is rejected.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { poseidon } from "./lib/hash.mjs";
import { buildInput, prove } from "./lib/prove.mjs";
import { issuerTree } from "./issuer-tree.mjs";
import { proof as toProof, inputs as toInputs } from "./snark-to-soroban.mjs";

const NETWORK = process.env.STELLAR_NETWORK ?? "testnet";
const ADMIN_KEY = process.env.STELLAR_ACCOUNT ?? "munis-deployer";
const ISSUER_KEY = process.env.MUNIS_ISSUER_ACCOUNT ?? "munis-issuer";
const cfg = JSON.parse(readFileSync(new URL(`../deployments/${NETWORK}.json`, import.meta.url), "utf8"));
const { registry, token, pool } = cfg.contracts;
const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));

const results = [];
const link = (h) => `https://stellar.expert/explorer/${NETWORK}/tx/${h}`;

function stellar(args) {
  return execFileSync("stellar", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

/**
 * Invoke a contract function with the CLI and return { ok, out, hash, error }.
 * Views (`view: true`) are simulated only, so they have no tx hash.
 * Throws only if the outcome differs from `expectFail`.
 */
function invoke(source, id, fn, args, label, { expectFail = false, view = false } = {}) {
  const send = view ? "--send=no" : "--send=yes";
  const argv = ["contract", "invoke", "--id", id, "--source", source, "--network", NETWORK, send, "--", fn];
  for (const [k, v] of Object.entries(args)) argv.push(`--${k}`, typeof v === "string" ? v : JSON.stringify(v));
  const r = spawnSync("stellar", argv, { encoding: "utf8" });
  const out = r.stdout ?? "", err = (r.stderr ?? "") + (r.error ? String(r.error) : "");
  const ok = r.status === 0;
  const hash = (err.match(/tx\/([0-9a-f]{64})/) ?? [])[1];
  const error = ok ? undefined : (err.match(/Error\(\w+, #?\w+\)/) ?? [err.trim().split("\n").pop()])[0];
  const status = ok ? "ok" : "REJECTED";
  console.log(`  ${ok ? "✔" : "✘"} ${label}: ${status}${out.trim() ? ` → ${out.trim().slice(0, 80)}` : ""}${error ? ` (${error})` : ""}`);
  if (hash) console.log(`      ${link(hash)}`);
  results.push({ label, ok, hash, error });
  if (ok === expectFail) throw new Error(`${label}: expected ${expectFail ? "failure" : "success"}`);
  return { ok, out: out.trim(), hash, error };
}

function freshWallet(name) {
  stellar(["keys", "generate", name, "--network", NETWORK, "--fund", "--overwrite", "-q"]);
  return stellar(["keys", "address", name]).trim();
}

console.log(`Munis demo on ${NETWORK}\n  registry ${registry}\n  token    ${token} (MTB)\n  pool     ${pool}\n`);

console.log("1. Fresh wallets");
const A = freshWallet("munis-demo-a");
const B = freshWallet("munis-demo-b");
console.log(`  A ${A}\n  B ${B}\n`);

console.log("2. Mock issuer approves a credential for A's holder and publishes the root");
const now = Math.floor(Date.now() / 1000);
const secret = BigInt("0x" + randomBytes(31).toString("hex")); // < 2^248, a field element
const credential = { id: "holder-a", birthYear: 1991, jurisdiction: 566, tier: 2, credentialExpiry: now + 365 * 86400, credentialSecret: secret };
const secretHash = await poseidon([secret]); // all the issuer sees of the secret
const others = read("circuits/examples/credentials.json");
const tree = await issuerTree([...others, { ...credential, credentialSecret: undefined, secretHash }]);
console.log(`  issuer root ${tree.root}`);
invoke(ISSUER_KEY, registry, "publish_root", { issuer: cfg.issuer, root: tree.root }, "publish_root");

console.log("\n3. A proves eligibility (age 18+, jurisdiction NG, tier 2) without revealing them");
const policy = read("circuits/examples/policy.json");
const input = await buildInput({
  credential, issuerPath: tree.credentials["holder-a"], issuerRoot: tree.root, policy, wallet: A,
  expiry: now + 30 * 86400,
});
const t0 = performance.now();
const { proof, publicSignals } = await prove(input);
console.log(`  proof generated in ${Math.round(performance.now() - t0)} ms; public inputs: policyId, walletHash, nullifier, expiry, issuerRoot`);
if (publicSignals[0] !== cfg.policyId) throw new Error("policy mismatch with deployment");
invoke("munis-demo-a", registry, "prove", { wallet: A, policy_id: cfg.policyId, proof: toProof(proof), public_inputs: toInputs(publicSignals) }, "registry.prove(A)");
invoke(ADMIN_KEY, registry, "is_eligible", { wallet: A, policy_id: cfg.policyId }, "is_eligible(A)", { view: true });

console.log("\n4. A receives MTB and deposits into the pool");
invoke(ISSUER_KEY, token, "mint", { to: A, amount: "1000", operator: cfg.issuer }, "token.mint(A, 1000)");
invoke("munis-demo-a", pool, "deposit", { from: A, amount: "600" }, "pool.deposit(A, 600)");
invoke(ADMIN_KEY, pool, "balance_of", { user: A }, "pool.balance_of(A)", { view: true });

console.log("\n5. B has no pass: the token itself rejects it");
invoke(ISSUER_KEY, token, "mint", { to: B, amount: "1000", operator: cfg.issuer }, "token.mint(B, 1000)", { expectFail: true });
invoke("munis-demo-a", token, "transfer", { from: A, to: B, amount: "100" }, "token.transfer(A → B, 100)", { expectFail: true });

console.log("\n6. A extends the pass with the same credential");
const renewal = await prove({ ...input, expiry: String(now + 60 * 86400) });
const proveArgs = (p) => ({ wallet: A, policy_id: cfg.policyId, proof: toProof(p.proof), public_inputs: toInputs(p.publicSignals) });
invoke("munis-demo-a", registry, "prove", proveArgs(renewal), "registry.prove(A), renewal");
invoke("munis-demo-a", registry, "prove", proveArgs({ proof, publicSignals }), "replay A's first proof", { expectFail: true });

console.log("\nSummary");
for (const r of results) console.log(`  ${r.ok ? "✔" : "✘"} ${r.label}${r.hash ? ` ${r.hash}` : ""}${r.error ? ` ${r.error}` : ""}`);
console.log("\nError(Contract, #1) from the token = munis_identity_verifier NotEligible; #6 from the registry = NullifierUsed.");
await globalThis.curve_bn128?.terminate();
