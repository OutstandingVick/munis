// Persistence for issued leaves, faucet claims, rate-limit counters and the issuer lock.
// UpstashStore (production, Vercel): Upstash Redis over REST. Every instance shares it, so the
// lock serializes issuer transactions across serverless instances.
// MemoryFileStore (local runs and tests): a JSON file for leaves and claims, memory for the rest.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { join } from "node:path"

export type IssuedLeaf = { leaf: string; issuedAt: number }

export interface Store {
	leaves(): Promise<IssuedLeaf[]>
	appendLeaf(l: IssuedLeaf): Promise<number>
	/** True if this wallet hadn't claimed yet (and marks it). */
	claimFaucet(wallet: string): Promise<boolean>
	unclaimFaucet(wallet: string): Promise<void>
	/** Count one hit for `key` in the current hour; returns the hits so far this hour. */
	hit(key: string): Promise<number>
	/** Run `fn` while holding the issuer lock, so issuer transactions never overlap. */
	withLock<T>(fn: () => Promise<T>): Promise<T>
}

const hourBucket = () => Math.floor(Date.now() / 3600_000)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

type FileData = { leaves: IssuedLeaf[]; faucet: string[] }

export class FileStore implements Store {
	private file: string
	private data: FileData
	private counters = new Map<string, number>()
	private lock: Promise<unknown> = Promise.resolve()

	constructor(dir: string) {
		mkdirSync(dir, { recursive: true })
		this.file = join(dir, "issuer.json")
		try {
			this.data = JSON.parse(readFileSync(this.file, "utf8")) as FileData
		} catch {
			this.data = { leaves: [], faucet: [] }
		}
	}
	private save() {
		writeFileSync(this.file + ".tmp", JSON.stringify(this.data))
		renameSync(this.file + ".tmp", this.file)
	}
	async leaves() {
		return [...this.data.leaves]
	}
	async appendLeaf(l: IssuedLeaf) {
		this.data.leaves.push(l)
		this.save()
		return this.data.leaves.length - 1
	}
	async claimFaucet(wallet: string) {
		if (this.data.faucet.includes(wallet)) return false
		this.data.faucet.push(wallet)
		this.save()
		return true
	}
	async unclaimFaucet(wallet: string) {
		this.data.faucet = this.data.faucet.filter((w) => w !== wallet)
		this.save()
	}
	async hit(key: string) {
		const k = `${key}:${hourBucket()}`
		const n = (this.counters.get(k) ?? 0) + 1
		this.counters.set(k, n)
		return n
	}
	withLock<T>(fn: () => Promise<T>): Promise<T> {
		const p = this.lock.then(fn, fn)
		this.lock = p.catch(() => undefined)
		return p
	}
}

const RELEASE =
	"if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end"

export class UpstashStore implements Store {
	constructor(
		private url: string,
		private token: string,
		private prefix = "munis-issuer",
		private lockTtlMs = 60_000,
		private lockWaitMs = 45_000,
	) {}
	private async cmd<T>(...args: (string | number)[]): Promise<T> {
		const r = await fetch(this.url, {
			method: "POST",
			headers: {
				authorization: `Bearer ${this.token}`,
				"content-type": "application/json",
			},
			body: JSON.stringify(args),
		})
		if (!r.ok) throw new Error(`store error ${r.status}`)
		return ((await r.json()) as { result: T }).result
	}
	async leaves() {
		const raw = await this.cmd<string[]>(
			"LRANGE",
			`${this.prefix}:leaves`,
			0,
			-1,
		)
		return raw.map((s) => JSON.parse(s) as IssuedLeaf)
	}
	async appendLeaf(l: IssuedLeaf) {
		return (
			(await this.cmd<number>(
				"RPUSH",
				`${this.prefix}:leaves`,
				JSON.stringify(l),
			)) - 1
		)
	}
	async claimFaucet(wallet: string) {
		return (
			(await this.cmd<number>("SADD", `${this.prefix}:faucet`, wallet)) === 1
		)
	}
	async unclaimFaucet(wallet: string) {
		await this.cmd("SREM", `${this.prefix}:faucet`, wallet)
	}
	async hit(key: string) {
		const k = `${this.prefix}:rl:${key}:${hourBucket()}`
		const n = await this.cmd<number>("INCR", k)
		if (n === 1) await this.cmd("EXPIRE", k, 3600)
		return n
	}
	async withLock<T>(fn: () => Promise<T>): Promise<T> {
		const key = `${this.prefix}:lock`
		const token = crypto.randomUUID()
		const deadline = Date.now() + this.lockWaitMs
		while (
			(await this.cmd<string | null>(
				"SET",
				key,
				token,
				"NX",
				"PX",
				this.lockTtlMs,
			)) !== "OK"
		) {
			if (Date.now() > deadline)
				throw new Error("issuer busy: lock wait timed out")
			await sleep(250)
		}
		try {
			return await fn()
		} finally {
			await this.cmd("EVAL", RELEASE, 1, key, token)
		}
	}
}

export function makeStore(kind: "file" | "upstash", dataDir: string): Store {
	if (kind === "upstash") {
		const url =
			process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL
		const token =
			process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN
		if (!url || !token)
			throw new Error(
				"upstash store needs UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN",
			)
		return new UpstashStore(url, token)
	}
	return new FileStore(dataDir)
}
