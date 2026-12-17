#!/usr/bin/env node
// Simulate munis-verifier.verify_proof on testnet and print CPU instructions
// and resource fee.
//   node scripts/measure-cost.mjs <contractId> <proof.json> <public.json>
import { readFileSync } from "node:fs";
import { Contract, Keypair, TransactionBuilder, Networks, nativeToScVal, scValToNative, xdr, Account } from "@stellar/stellar-sdk";
import { proof as toProof, inputs as toInputs } from "./snark-to-soroban.mjs";

const [id, proofFile, publicFile] = process.argv.slice(2);
const p = toProof(JSON.parse(readFileSync(proofFile, "utf8")));
const ins = toInputs(JSON.parse(readFileSync(publicFile, "utf8")));

const bytes = (hex) => xdr.ScVal.scvBytes(Buffer.from(hex, "hex"));
const proofVal = xdr.ScVal.scvMap(
  ["a", "b", "c"].map((k) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(k), val: bytes(p[k]) })),
);
const inputsVal = xdr.ScVal.scvVec(ins.map((s) => nativeToScVal(BigInt(s), { type: "u256" })));

const source = new Account(Keypair.random().publicKey(), "0");
const tx = new TransactionBuilder(source, { fee: "100", networkPassphrase: Networks.TESTNET })
  .addOperation(new Contract(id).call("verify_proof", proofVal, inputsVal))
  .setTimeout(30)
  .build();
// Raw JSON-RPC so we can read the simulation's cost fields directly.
const r = await fetch("https://soroban-testnet.stellar.org", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "simulateTransaction", params: { transaction: tx.toXDR() } }),
}).then((x) => x.json());
const sim = r.result;
if (sim.error) throw new Error(sim.error);
const data = xdr.SorobanTransactionData.fromXDR(sim.transactionData, "base64");
console.log(JSON.stringify({
  result: scValToNative(xdr.ScVal.fromXDR(sim.results[0].xdr, "base64")),
  // RPC no longer returns memory; see the Rust cost test for memory.
  cpu_instructions: Number(data.resources.instructions),
  resource_fee_stroops: Number(sim.minResourceFee),
}, null, 2));
