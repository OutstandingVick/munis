import { Keypair } from "@stellar/stellar-sdk"
import deployment from "../../deployments/testnet.json" with { type: "json" }

export type Deployment = typeof deployment

function env(name: string, fallback?: string): string {
	const v = process.env[name] ?? fallback
	if (v === undefined || v === "") throw new Error(`missing env var ${name}`)
	return v
}

/** Read the issuer's configuration from the environment. See .env.example for every variable. */
export function loadConfig() {
	if (deployment.network !== "testnet")
		throw new Error("the mock issuer only runs on testnet")
	// The issuer's secret key: only ever read from the environment, never logged or returned.
	const issuerKeypair = Keypair.fromSecret(env("ISSUER_SECRET"))
	if (issuerKeypair.publicKey() !== deployment.issuer) {
		throw new Error(
			`ISSUER_SECRET is for ${issuerKeypair.publicKey()}, deployment expects ${deployment.issuer}`,
		)
	}
	const onVercel = !!process.env.VERCEL
	return {
		deployment,
		issuerKeypair,
		port: Number(env("PORT", "8787")),
		/** Origins allowed by CORS, comma-separated. */
		allowedOrigins: env("ALLOWED_ORIGINS", "http://localhost:5173")
			.split(",")
			.map((o) => o.trim()),
		store: env("ISSUER_STORE", onVercel ? "upstash" : "file") as
			"file" | "upstash",
		dataDir: env(
			"ISSUER_DATA_DIR",
			new URL("../data", import.meta.url).pathname,
		),
		limits: {
			credentialsPerIpPerHour: Number(
				env("LIMIT_CREDENTIALS_PER_IP_HOUR", "10"),
			),
			credentialsPerHour: Number(env("LIMIT_CREDENTIALS_PER_HOUR", "200")),
			faucetAmount: BigInt(env("FAUCET_AMOUNT", "1000")),
		},
	}
}
export type Config = ReturnType<typeof loadConfig>
