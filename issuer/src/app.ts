import { StrKey } from "@stellar/stellar-sdk"
import { Hono } from "hono"
import { cors } from "hono/cors"
import { HttpError, Issuer } from "./issuer.js"

/**
 * The issuer's HTTP API, served under `/api` both locally (server.ts) and on Vercel (api/).
 * GET /api/health, GET /api/policy, GET /api/path?leaf=, POST /api/credential, POST /api/faucet.
 */
export function makeApp(issuer: Issuer) {
	const { limits, allowedOrigins } = issuer.cfg
	const app = new Hono().basePath("/api")
	const ip = (c: { req: { header: (n: string) => string | undefined } }) =>
		c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
		c.req.header("x-real-ip") ??
		"local"
	const limit = async (key: string, max: number, message: string) => {
		if ((await issuer.store.hit(key)) > max)
			throw new HttpError(429, "RateLimited", message)
	}

	app.use(
		"*",
		cors({
			origin: (origin) => (allowedOrigins.includes(origin) ? origin : null),
		}),
	)

	app.onError((err, c) => {
		if (err instanceof HttpError)
			return c.json(
				{ error: err.code, message: err.message },
				err.status as 400,
			)
		console.error("issuer error:", err.message) // never the request body or key
		return c.json(
			{ error: "Internal", message: "issuer error, try again" },
			500,
		)
	})

	app.get("/health", (c) =>
		c.json({
			ok: true,
			mock: true,
			network: issuer.cfg.deployment.network,
			issuer: issuer.cfg.deployment.issuer,
		}),
	)

	app.get("/policy", async (c) => {
		c.header("cache-control", "public, max-age=300")
		return c.json(await issuer.policyInfo())
	})

	// A query, not /path/:leaf: Vercel only routes one segment to api/[...path].ts.
	app.get("/path", async (c) =>
		c.json(await issuer.path(c.req.query("leaf") ?? "")),
	)

	app.post("/credential", async (c) => {
		const req = Issuer.validate(await c.req.json().catch(() => ({})))
		await limit(
			`ip:${ip(c)}`,
			limits.credentialsPerIpPerHour,
			"too many credentials from this address, try again later",
		)
		await limit(
			"all",
			limits.credentialsPerHour,
			"the demo issuer is busy, try again later",
		)
		return c.json(await issuer.issue(req))
	})

	app.post("/faucet", async (c) => {
		const { wallet } = (await c.req.json().catch(() => ({}))) as {
			wallet?: string
		}
		if (!wallet || !StrKey.isValidEd25519PublicKey(wallet))
			throw new HttpError(400, "BadRequest", "wallet must be a G... address")
		await limit(
			`faucet:${ip(c)}`,
			limits.credentialsPerIpPerHour,
			"too many requests, try again later",
		)
		return c.json(await issuer.faucet(wallet))
	})

	return app
}
