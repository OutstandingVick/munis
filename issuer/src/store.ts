// Persistence for issued leaves and faucet claims.
// FileStore: a JSON file (local runs, or a host with a disk).
// UpstashStore: Upstash Redis REST (Vercel KV / serverless), via UPSTASH_REDIS_REST_URL + _TOKEN.
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs"
import { join } from "node:path"

export type IssuedLeaf = { leaf: string; issuedAt: number }

export interface Store {
	leaves(): Promise<IssuedLeaf[]>
	appendLeaf(l: IssuedLeaf): Promise<number>
	/** Returns true if this wallet hadn't claimed yet (and marks it). */
	claimFaucet(wallet: string): Promise<boolean>
	unclaimFaucet(wallet: string): Promise<void>
}

type FileData = { leaves: IssuedLeaf[]; faucet: string[] }

export class FileStore implements Store {
	private file: string
	private data: FileData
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
}

export class UpstashStore implements Store {
	constructor(
		private url: string,
		private token: string,
		private prefix = "munis-issuer",
	) {}
	private async cmd<T>(...args: (string | number)[]): Promise<T> {
		const r = await fetch(this.url, {
			method: "POST",
			headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
			body: JSON.stringify(args),
		})
		if (!r.ok) throw new Error(`store error ${r.status}`)
		return ((await r.json()) as { result: T }).result
	}
	async leaves() {
		const raw = await this.cmd<string[]>("LRANGE", `${this.prefix}:leaves`, 0, -1)
		return raw.map((s) => JSON.parse(s) as IssuedLeaf)
	}
	async appendLeaf(l: IssuedLeaf) {
		return (await this.cmd<number>("RPUSH", `${this.prefix}:leaves`, JSON.stringify(l))) - 1
	}
	async claimFaucet(wallet: string) {
		return (await this.cmd<number>("SADD", `${this.prefix}:faucet`, wallet)) === 1
	}
	async unclaimFaucet(wallet: string) {
		await this.cmd("SREM", `${this.prefix}:faucet`, wallet)
	}
}

export function makeStore(kind: "file" | "upstash", dataDir: string): Store {
	if (kind === "upstash") {
		const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL
		const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN
		if (!url || !token) throw new Error("upstash store needs UPSTASH_REDIS_REST_URL and _TOKEN")
		return new UpstashStore(url, token)
	}
	return new FileStore(dataDir)
}
