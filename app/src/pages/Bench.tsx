// Browser proving benchmark: proves a fixed example input and reports timings.
import { useState } from "react"
import benchInput from "../../../circuits/examples/bench-input.json"
import { prove, type Progress } from "../zk/prover"

export default function Bench() {
	const [log, setLog] = useState<string[]>([])
	const [p, setP] = useState<Progress>()
	const add = (s: string) => setLog((l) => [...l, s])

	async function run() {
		const t0 = performance.now()
		const input = benchInput as Record<string, unknown>
		try {
			const r = await prove(input, setP)
			add(
				`download+load ${Math.round(performance.now() - t0 - r.ms)} ms, prove ${r.ms} ms, cached=${p?.fromCache ?? "?"}`,
			)
			const mem = (
				performance as unknown as { memory?: { usedJSHeapSize: number } }
			).memory
			if (mem) add(`JS heap after: ${(mem.usedJSHeapSize / 1e6).toFixed(0)} MB`)
			;(window as unknown as { benchResult: unknown }).benchResult = {
				proveMs: r.ms,
				total: Math.round(performance.now() - t0),
				signals: r.publicSignals,
			}
		} catch (e) {
			add(`error: ${String(e)}`)
		}
	}
	return (
		<div>
			<h2>Browser proving benchmark</h2>
			<button onClick={() => void run()}>Prove example</button>
			{p && (
				<p>
					{((p.loaded / (p.total || 1)) * 100).toFixed(0)}% of{" "}
					{(p.total / 1e6).toFixed(1)} MB {p.fromCache ? "(cache)" : ""}
				</p>
			)}
			<pre>{log.join("\n")}</pre>
		</div>
	)
}
