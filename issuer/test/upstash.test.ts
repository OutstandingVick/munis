// UpstashStore against an in-memory stand-in for the Upstash REST API (SET NX PX, EVAL, INCR...).
import assert from "node:assert/strict"
import { test } from "node:test"
import { UpstashStore } from "../src/store.js"

function fakeUpstash() {
	const kv = new Map<string, unknown>()
	const realFetch = globalThis.fetch
	globalThis.fetch = (async (_url: string, init: { body: string }) => {
		const [cmd, ...a] = JSON.parse(init.body) as [
			string,
			...(string | number)[],
		]
		const k = String(a[0])
		let result: unknown
		switch (cmd) {
			case "SET":
				result = a.includes("NX") && kv.has(k) ? null : (kv.set(k, a[1]), "OK")
				break
			case "EVAL": // the release script: delete if the token matches
				result =
					kv.get(String(a[2])) === a[3] ? (kv.delete(String(a[2])), 1) : 0
				break
			case "INCR":
				kv.set(k, Number(kv.get(k) ?? 0) + 1)
				result = kv.get(k)
				break
			case "EXPIRE":
				result = 1
				break
			case "RPUSH":
				kv.set(k, [...((kv.get(k) as string[]) ?? []), a[1]])
				result = (kv.get(k) as string[]).length
				break
			case "LRANGE":
				result = kv.get(k) ?? []
				break
			case "SADD": {
				const set = (kv.get(k) as Set<string>) ?? new Set<string>()
				result = set.has(String(a[1])) ? 0 : (set.add(String(a[1])), 1)
				kv.set(k, set)
				break
			}
			default:
				throw new Error(`unexpected ${cmd}`)
		}
		return new Response(JSON.stringify({ result }))
	}) as typeof fetch
	return () => (globalThis.fetch = realFetch)
}

void test("lock serializes critical sections and is released after errors", async () => {
	const restore = fakeUpstash()
	try {
		const store = new UpstashStore("http://fake", "t", "p", 60_000, 5_000)
		let inside = 0
		let maxInside = 0
		const work = () =>
			store.withLock(async () => {
				maxInside = Math.max(maxInside, ++inside)
				await new Promise((r) => setTimeout(r, 30))
				inside--
			})
		await Promise.all([work(), work(), work()])
		assert.equal(maxInside, 1)
		await assert.rejects(
			store.withLock(async () => Promise.reject(new Error("boom"))),
		)
		await store.withLock(async () => undefined) // would time out if the lock leaked
	} finally {
		restore()
	}
})

void test("hit counts per key, faucet claims once, leaves append in order", async () => {
	const restore = fakeUpstash()
	try {
		const store = new UpstashStore("http://fake", "t")
		assert.equal(await store.hit("ip:1"), 1)
		assert.equal(await store.hit("ip:1"), 2)
		assert.equal(await store.hit("ip:2"), 1)
		assert.equal(await store.claimFaucet("G1"), true)
		assert.equal(await store.claimFaucet("G1"), false)
		assert.equal(await store.appendLeaf({ leaf: "1", issuedAt: 0 }), 0)
		assert.equal(await store.appendLeaf({ leaf: "2", issuedAt: 0 }), 1)
		assert.deepEqual(
			(await store.leaves()).map((l) => l.leaf),
			["1", "2"],
		)
	} finally {
		restore()
	}
})
