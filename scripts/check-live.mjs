#!/usr/bin/env node
// Status check for the live demo. Prints OK/FAIL per check; exits 1 if any fail.
//   npm run check:live                      # MUNIS_URL from .env or the default below
//   MUNIS_URL=https://... npm run check:live
import { readFileSync } from "node:fs";
import { Address, Contract, Keypair, TransactionBuilder, nativeToScVal, rpc, scValToNative, Account } from "@stellar/stellar-sdk";

const cfg = JSON.parse(readFileSync(new URL("../deployments/testnet.json", import.meta.url), "utf8"));
const URL_ = (process.env.MUNIS_URL ?? "https://munis-gilt.vercel.app").replace(/\/$/, "");
const server = new rpc.Server(cfg.rpcUrl);
let failed = 0;

async function check(name, fn) {
  const t = Date.now();
  try {
    const detail = await fn();
    console.log(`OK    ${name} (${Date.now() - t} ms)${detail ? `  ${detail}` : ""}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name} (${Date.now() - t} ms)  ${e.message}`);
  }
}

async function get(path, init) {
  const r = await fetch(URL_ + path, init);
  if (!r.ok) throw new Error(`${path} -> HTTP ${r.status}`);
  return r;
}

/** Simulate a read-only contract call (no account or signature needed). */
async function view(contractId, method, ...args) {
  const source = new Account(Keypair.random().publicKey(), "0");
  const tx = new TransactionBuilder(source, { fee: "100", networkPassphrase: cfg.networkPassphrase })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) throw new Error(sim.error.split("\n")[0]);
  return scValToNative(sim.result.retval);
}

console.log(`Munis live check: ${URL_}\n`);

await check("landing page", async () => {
  const html = await (await get("/")).text();
  if (!html.includes('id="root"')) throw new Error("no app root in page");
});

await check("demo page /app", async () => {
  const r = await get("/app");
  if (!r.ok || !(await r.text()).includes('id="root"')) throw new Error(`status ${r.status}`);
});

await check("proving key (immutable cache)", async () => {
  const html = await (await get("/")).text();
  const js = html.match(/\/assets\/index-[^"]+\.js/)?.[0];
  if (!js) throw new Error("no app bundle in page");
  // The prover is a lazy chunk: follow chunk imports from the entry until the zkey shows up.
  const seen = new Set([js]);
  const queue = [js];
  let zkey;
  while (queue.length && !zkey && seen.size < 40) {
    const src = await (await get(queue.shift())).text();
    zkey = src.match(/\/?assets\/eligibility-[\w-]+\.zkey/)?.[0];
    for (const m of src.matchAll(/assets\/[\w-]+\.js/g)) {
      const p = "/" + m[0];
      if (!seen.has(p)) seen.add(p), queue.push(p);
    }
  }
  if (zkey && !zkey.startsWith("/")) zkey = "/" + zkey;
  if (!zkey) throw new Error("no zkey URL in bundle");
  const r = await get(zkey);
  const cc = r.headers.get("cache-control") ?? "";
  if (!cc.includes("immutable")) throw new Error(`cache-control: ${cc}`);
  const size = (await r.arrayBuffer()).byteLength;
  if (size < 1e6) throw new Error(`zkey is only ${size} bytes`);
  return `${zkey} ${(size / 1e6).toFixed(1)} MB`;
});

await check("issuer /api/health", async () => {
  const h = await (await get("/api/health")).json();
  if (!h.ok || h.issuer !== cfg.issuer) throw new Error(`unexpected: ${JSON.stringify(h)}`);
  return `issuer ${h.issuer.slice(0, 8)}…`;
});

await check("issuer /api/policy", async () => {
  const p = await (await get("/api/policy")).json();
  if (p.policyId !== cfg.policyId) throw new Error("policyId does not match deployments/testnet.json");
});

await check("issuer rejects bad input", async () => {
  const r = await fetch(URL_ + "/api/credential", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  if (r.status !== 400) throw new Error(`expected 400, got ${r.status}`);
});

await check("issuer /api/path is routed (used to renew)", async () => {
  const r = await fetch(URL_ + "/api/path?leaf=5");
  const body = await r.json().catch(() => ({}));
  if (r.status !== 404 || body.error !== "LeafNotFound") throw new Error(`status ${r.status}, ${JSON.stringify(body)}`);
});

await check("demo bundle uses this deployment's registry", async () => {
  const html = await (await get("/")).text();
  const queue = [html.match(/\/assets\/index-[^"]+\.js/)?.[0]];
  const seen = new Set(queue);
  while (queue.length && queue[0] && seen.size < 40) {
    const src = await (await get(queue.shift())).text();
    if (src.includes(cfg.contracts.registry)) return;
    for (const m of src.matchAll(/assets\/[\w-]+\.js/g)) {
      const p = "/" + m[0];
      if (!seen.has(p)) seen.add(p), queue.push(p);
    }
  }
  throw new Error("the live site is serving another deployment");
});

await check("registry: policy registered and active", async () => {
  const p = await view(cfg.contracts.registry, "policy", nativeToScVal(BigInt(cfg.policyId), { type: "u256" }));
  if (!p?.active) throw new Error(`policy: ${JSON.stringify(p, (_, v) => (typeof v === "bigint" ? String(v) : v))}`);
});

await check("registry: issuer has a published root", async () => {
  const roots = await view(cfg.contracts.registry, "roots", new Address(cfg.issuer).toScVal());
  if (!roots?.length) throw new Error("no roots");
  return `${roots.length} recent root(s)`;
});

await check("token: wallet without a pass is not eligible", async () => {
  const ok = await view(cfg.contracts.registry, "is_eligible", new Address(Keypair.random().publicKey()).toScVal(), nativeToScVal(BigInt(cfg.policyId), { type: "u256" }));
  if (ok !== false) throw new Error("random wallet reported eligible");
});

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks OK");
process.exit(failed ? 1 : 0);
