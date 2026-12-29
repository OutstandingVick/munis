// Issuer tests, offline: a fake chain records calls instead of hitting testnet.
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { Address, Keypair, type xdr } from "@stellar/stellar-sdk"
import * as snarkjs from "snarkjs"
import { poseidon } from "../../scripts/lib/hash.mjs"
import { buildInput, prove } from "../../scripts/lib/prove.mjs"
import { makeApp } from "../src/app.js"
import { type Chain } from "../src/chain.js"
import { type Config } from "../src/config.js"
import { Issuer } from "../src/issuer.js"
import { FileStore } from "../src/store.js"

const root = new URL("../../", import.meta.url)
const deployment = JSON.parse(
	readFileSync(new URL("deployments/testnet.json", root), "utf8"),
)
const VK = JSON.parse(
	readFileSync(new URL("circuits/keys/verification_key.json", root), "utf8"),
)

class FakeChain {
	sent: { method: string }[] = []
	eligible = new Set<string>()
	async view(_id: string, method: string, wallet: xdr.ScVal) {
		assert.equal(method, "is_eligible")
		return this.eligible.has(Address.fromScVal(wallet).toString())
	}
	async send(_id: string, method: string) {
		this.sent.push({ method })
		return { hash: `fake-${this.sent.length}` }
	}
}

function setup(limits: Partial<Config["limits"]> = {}) {
	const cfg = {
		deployment,
		issuerKeypair: Keypair.random(),
		port: 0,
		allowedOrigins: ["http://localhost:5173"],
		store: "file",
		dataDir: mkdtempSync(join(tmpdir(), "issuer-")),
		limits: {
			credentialsPerIpPerHour: 10,
			credentialsPerHour: 200,
			faucetAmount: 1000n,
			...limits,
		},
	} as Config
	const chain = new FakeChain()
	const issuer = new Issuer(
		cfg,
		new FileStore(cfg.dataDir),
		chain as unknown as Chain,
	)
	return { issuer, chain, app: makeApp(issuer) }
}

const post = (
	app: ReturnType<typeof makeApp>,
	path: string,
	body: unknown,
	ip = "1.2.3.4",
) =>
	app.request(path, {
		method: "POST",
		body: JSON.stringify(body),
		headers: { "content-type": "application/json", "x-forwarded-for": ip },
	})

void test("issued credential + returned path prove against the published root", async () => {
	const { app, chain } = setup()
	const secret = 987654321n
	const res = await post(app, "/api/credential", {
		birthYear: 1990,
		jurisdiction: 566,
		tier: 2,
		secretHash: String(await poseidon([secret])),
	})
	assert.equal(res.status, 200)
	const body = (await res.json()) as {
		credential: {
			birthYear: number
			jurisdiction: number
			tier: number
			credentialExpiry: number
		}
		issuerRoot: string
		pathElements: string[]
		pathIndices: number[]
	}
	assert.deepEqual(
		chain.sent.map((s) => s.method),
		["publish_root"],
	)
	assert.equal(body.pathElements.length, 16)
	// The secret was never sent; the holder combines it with the returned path.
	const policy = JSON.parse(
		readFileSync(new URL("circuits/examples/policy.json", root), "utf8"),
	)
	const input = await buildInput({
		credential: { ...body.credential, credentialSecret: secret },
		issuerPath: body,
		issuerRoot: body.issuerRoot,
		policy,
		wallet: Keypair.random().publicKey(),
		expiry: body.credential.credentialExpiry,
	})
	const { proof, publicSignals } = await prove(input)
	assert.ok(await snarkjs.groth16.verify(VK, publicSignals, proof))
	assert.equal(publicSignals[4], body.issuerRoot)
})

void test("second credential lands at index 1 and the tree persists", async () => {
	const { app, issuer } = setup()
	for (const s of [1n, 2n]) {
		await post(app, "/api/credential", {
			birthYear: 1990,
			jurisdiction: 566,
			tier: 2,
			secretHash: String(await poseidon([s])),
		})
	}
	assert.equal((await new FileStore(issuer.cfg.dataDir).leaves()).length, 2)
})

void test("a holder can fetch a fresh path after newer credentials", async () => {
	const { app } = setup()
	const issue = async (s: bigint) =>
		(await (
			await post(app, "/api/credential", {
				birthYear: 1990,
				jurisdiction: 566,
				tier: 2,
				secretHash: String(await poseidon([s])),
			})
		).json()) as { leaf: string; issuerRoot: string }
	const first = await issue(21n)
	const latest = await issue(22n)
	const res = await app.request(`/api/path?leaf=${first.leaf}`)
	assert.equal(res.status, 200)
	const path = (await res.json()) as {
		issuerRoot: string
		pathElements: string[]
	}
	assert.notEqual(path.issuerRoot, first.issuerRoot)
	assert.equal(path.issuerRoot, latest.issuerRoot)
	assert.equal(path.pathElements.length, 16)
	assert.equal((await app.request("/api/path?leaf=5")).status, 404)
	assert.equal((await app.request("/api/path?leaf=nope")).status, 404)
})

void test("bad input is rejected", async () => {
	const { app, chain } = setup()
	for (const bad of [
		{ birthYear: 1990, jurisdiction: 566, tier: 2, secretHash: "0" },
		{
			birthYear: 1990,
			jurisdiction: 566,
			tier: 2,
			secretHash:
				"21888242871839275222246405745257275088548364400416034343698204186575808495617",
		},
		{ birthYear: 1800, jurisdiction: 566, tier: 2, secretHash: "5" },
		{ birthYear: 1990, jurisdiction: 566, tier: 2.5, secretHash: "5" },
	]) {
		assert.equal((await post(app, "/api/credential", bad)).status, 400)
	}
	assert.equal(chain.sent.length, 0)
})

void test("per-IP rate limit", async () => {
	const { app } = setup({ credentialsPerIpPerHour: 2 })
	const ok = { birthYear: 1990, jurisdiction: 566, tier: 2, secretHash: "5" }
	assert.equal((await post(app, "/api/credential", ok)).status, 200)
	assert.equal((await post(app, "/api/credential", ok)).status, 200)
	assert.equal((await post(app, "/api/credential", ok)).status, 429)
	assert.equal((await post(app, "/api/credential", ok, "5.6.7.8")).status, 200)
})

void test("faucet: only eligible wallets, once each", async () => {
	const { app, chain } = setup()
	const w = Keypair.random().publicKey()
	assert.equal((await post(app, "/api/faucet", { wallet: w })).status, 403)
	chain.eligible.add(w)
	const r = await post(app, "/api/faucet", { wallet: w })
	assert.equal(r.status, 200)
	assert.deepEqual(
		chain.sent.map((s) => s.method),
		["mint"],
	)
	assert.equal((await post(app, "/api/faucet", { wallet: w })).status, 409)
	assert.equal((await post(app, "/api/faucet", { wallet: "nope" })).status, 400)
})

void test("CORS allows only configured origins", async () => {
	const { app } = setup()
	const ok = await app.request("/api/health", {
		headers: { origin: "http://localhost:5173" },
	})
	assert.equal(
		ok.headers.get("access-control-allow-origin"),
		"http://localhost:5173",
	)
	const no = await app.request("/api/health", {
		headers: { origin: "https://evil.example" },
	})
	assert.equal(no.headers.get("access-control-allow-origin"), null)
})

void test("concurrent credentials are serialized: each root includes every earlier leaf", async () => {
	const { app, issuer } = setup()
	const reqs = await Promise.all(
		[11n, 12n, 13n].map(async (s, i) =>
			post(
				app,
				"/api/credential",
				{
					birthYear: 1990,
					jurisdiction: 566,
					tier: 2,
					secretHash: String(await poseidon([s])),
				},
				`9.9.9.${i}`,
			),
		),
	)
	const bodies = (await Promise.all(reqs.map((r) => r.json()))) as {
		leafIndex: number
	}[]
	assert.deepEqual(bodies.map((b) => b.leafIndex).sort(), [0, 1, 2])
	assert.equal((await issuer.store.leaves()).length, 3)
})

test.after(async () => {
	await (
		globalThis as { curve_bn128?: { terminate(): Promise<void> } }
	).curve_bn128?.terminate()
})
