#!/usr/bin/env node
// Mock issuer: build the issuer Merkle tree from approved credentials.
//
//   node scripts/issuer-tree.mjs <credentials.json> [out.json]
//
// credentials.json: [{ "id": "alice", "birthYear": 1990, "jurisdiction": 566, "tier": 2,
//                      "credentialExpiry": 1830000000, "secretHash": "<Poseidon(secret)>" }]
// The holder keeps credentialSecret and only gives the issuer secretHash, so the issuer
// cannot compute the holder's nullifiers. For demos a "credentialSecret" field is also
// accepted and hashed here.
//
// Output: { root, depth, credentials: { <id>: { leafIndex, leaf, pathElements, pathIndices } } }
import { readFileSync, writeFileSync } from "node:fs";
import { credentialLeaf, ISSUER_DEPTH } from "./lib/credential.mjs";
import { buildTree } from "./lib/merkle.mjs";

export async function issuerTree(credentials) {
  const leaves = await Promise.all(credentials.map(credentialLeaf));
  const tree = await buildTree(leaves, ISSUER_DEPTH);
  const out = { root: String(tree.root), depth: ISSUER_DEPTH, credentials: {} };
  credentials.forEach((c, i) => {
    out.credentials[c.id ?? String(i)] = { leafIndex: i, leaf: String(leaves[i]), ...tree.path(i) };
  });
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [input, output] = process.argv.slice(2);
  if (!input) {
    console.error("usage: issuer-tree.mjs <credentials.json> [out.json]");
    process.exit(2);
  }
  const result = await issuerTree(JSON.parse(readFileSync(input, "utf8")));
  const json = JSON.stringify(result, null, 2) + "\n";
  output ? writeFileSync(output, json) : process.stdout.write(json);
  if (output) console.error(`root ${result.root} (${Object.keys(result.credentials).length} credentials) -> ${output}`);
}
