// In-browser Groth16 proving for the eligibility circuit.
// The witness generator (2 MB) and proving key (6.7 MB) are fetched once and kept in the
// Cache API, so later visits prove without downloading them again. Vite emits them with
// content-hashed names, so they can be cached forever and change URL when the keys change.
import * as snarkjs from "snarkjs"
import wasmUrl from "../../../circuits/keys/eligibility.wasm?url"
import zkeyUrl from "../../../circuits/keys/eligibility.zkey?url"

const CACHE = "munis-zk-v1"
export const ASSETS = { wasm: wasmUrl, zkey: zkeyUrl }

export type Progress = { loaded: number; total: number; fromCache: boolean }

async function fetchCached(
	url: string,
	onProgress?: (p: Progress) => void,
): Promise<Uint8Array> {
	const cache = "caches" in window ? await caches.open(CACHE) : undefined
	const hit = await cache?.match(url)
	if (hit) {
		const buf = new Uint8Array(await hit.arrayBuffer())
		onProgress?.({ loaded: buf.length, total: buf.length, fromCache: true })
		return buf
	}
	const res = await fetch(url)
	if (!res.ok || !res.body)
		throw new Error(`failed to load ${url}: ${res.status}`)
	const total = Number(res.headers.get("content-length") ?? 0)
	const reader = res.body.getReader()
	const chunks: Uint8Array[] = []
	let loaded = 0
	for (;;) {
		const { done, value } = await reader.read()
		if (done) break
		chunks.push(value)
		loaded += value.length
		onProgress?.({ loaded, total: total || loaded, fromCache: false })
	}
	const buf = new Uint8Array(loaded)
	let off = 0
	for (const c of chunks) {
		buf.set(c, off)
		off += c.length
	}
	await cache?.put(url, new Response(buf.slice()))
	return buf
}

export type ProveResult = {
	proof: snarkjs.Groth16Proof
	publicSignals: string[]
	ms: number
}

let assets: Promise<[Uint8Array, Uint8Array]> | undefined

/** Download (or read from cache) both proving assets. Progress covers the combined size. */
export function loadAssets(onProgress?: (p: Progress) => void) {
	if (!assets) {
		const state = {
			wasm: { loaded: 0, total: 0, c: false },
			zkey: { loaded: 0, total: 0, c: false },
		}
		const report = () =>
			onProgress?.({
				loaded: state.wasm.loaded + state.zkey.loaded,
				total: state.wasm.total + state.zkey.total,
				fromCache: state.wasm.c && state.zkey.c,
			})
		const track = (k: "wasm" | "zkey") => (p: Progress) => {
			state[k] = { loaded: p.loaded, total: p.total, c: p.fromCache }
			report()
		}
		assets = Promise.all([
			fetchCached(ASSETS.wasm, track("wasm")),
			fetchCached(ASSETS.zkey, track("zkey")),
		])
		assets.catch(() => (assets = undefined))
	}
	return assets
}

export async function prove(
	input: Record<string, unknown>,
	onProgress?: (p: Progress) => void,
): Promise<ProveResult> {
	const [wasm, zkey] = await loadAssets(onProgress)
	const t0 = performance.now()
	const { proof, publicSignals } = await snarkjs.groth16.fullProve(
		input as snarkjs.CircuitSignals,
		{ type: "mem", data: wasm } as never,
		{ type: "mem", data: zkey } as never,
	)
	return { proof, publicSignals, ms: Math.round(performance.now() - t0) }
}
