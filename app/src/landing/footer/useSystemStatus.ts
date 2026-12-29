import { useEffect, useState } from "react"
import { deployment, ISSUER_URL } from "../../munis/config"

export type Status = "checking" | "up" | "down"

const timeout = () => AbortSignal.timeout(8000)

async function issuerUp() {
	const res = await fetch(`${ISSUER_URL}/health`, { signal: timeout() })
	return res.ok && ((await res.json()) as { ok?: boolean }).ok === true
}

async function testnetUp() {
	const res = await fetch(deployment.rpcUrl, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }),
		signal: timeout(),
	})
	const body = (await res.json()) as { result?: { status?: string } }
	return body.result?.status === "healthy"
}

/** Live status of what the demo depends on: the issuer API and Stellar testnet. */
export function useSystemStatus(): Status {
	const [status, setStatus] = useState<Status>("checking")
	useEffect(() => {
		let mounted = true
		void Promise.all([issuerUp(), testnetUp()])
			.then((checks) => checks.every(Boolean))
			.catch(() => false)
			.then((up) => mounted && setStatus(up ? "up" : "down"))
		return () => {
			mounted = false
		}
	}, [])
	return status
}
