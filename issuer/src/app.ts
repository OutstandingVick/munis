import { Hono } from "hono"
import { cors } from "hono/cors"
import { StrKey } from "@stellar/stellar-sdk"
import { HttpError, Issuer } from "./issuer.js"

/** Sliding one-hour window per key, in memory. */
export class RateLimiter {
	private hits = new Map<string, number[]>()
	constructor(private perHour: number) {}
	take(key: string): boolean {
		const now = Date.now()
		const recent = (this.hits.get(key) ?? []).filter((t) => t > now - 3600_000)
		if (recent.length >= this.perHour) return false
		recent.push(now)
		this.hits.set(key, recent)
		return true
	}
}

export function makeApp(issuer: Issuer) {
	const app = new Hono()
	const perIp = new RateLimiter(issuer.cfg.limits.credentialsPerIpPerHour)
	const faucetPerIp = new RateLimiter(issuer.cfg.limits.credentialsPerIpPerHour)
	const ip = (c: { req: { header: (n: string) => string | undefined } }) =>
		c.req.header("x-forwarded-for")?.split(",")[0].trim() ?? c.req.header("x-real-ip") ?? "local"

	app.use("*", cors({ origin: issuer.cfg.allowedOrigin }))

	app.onError((err, c) => {
		if (err instanceof HttpError) return c.json({ error: err.code, message: err.message }, err.status as 400)
		console.error("issuer error:", err.message) // never the request body or key
		return c.json({ error: "Internal", message: "issuer error, try again" }, 500)
	})

	app.get("/health", (c) => c.json({ ok: true, mock: true, network: issuer.cfg.deployment.network }))

	app.get("/policy", async (c) => c.json(await issuer.policyInfo()))

	app.post("/credential", async (c) => {
		const req = Issuer.validate(await c.req.json().catch(() => ({})))
		if (!perIp.take(ip(c))) throw new HttpError(429, "RateLimited", "too many credentials from this address, try again later")
		if ((await issuer.issuedInLastHour()) >= issuer.cfg.limits.credentialsPerHour) {
			throw new HttpError(429, "RateLimited", "the demo issuer is busy, try again later")
		}
		return c.json(await issuer.issue(req))
	})

	app.post("/faucet", async (c) => {
		const { wallet } = (await c.req.json().catch(() => ({}))) as { wallet?: string }
		if (!wallet || !StrKey.isValidEd25519PublicKey(wallet)) throw new HttpError(400, "BadRequest", "wallet must be a G... address")
		if (!faucetPerIp.take(ip(c))) throw new HttpError(429, "RateLimited", "too many requests, try again later")
		return c.json(await issuer.faucet(wallet))
	})

	return app
}
