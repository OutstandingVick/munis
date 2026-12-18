import { readFileSync } from "node:fs"
import { Keypair } from "@stellar/stellar-sdk"

export type Deployment = {
	network: string
	rpcUrl: string
	networkPassphrase: string
	admin: string
	issuer: string
	policyId: string
	contracts: { registry: string; identityVerifier: string; compliance: string; token: string; pool: string }
}

function env(name: string, fallback?: string): string {
	const v = process.env[name] ?? fallback
	if (v === undefined) throw new Error(`missing env var ${name}`)
	return v
}

export function loadConfig() {
	const network = env("STELLAR_NETWORK", "testnet")
	if (network !== "testnet") throw new Error("the mock issuer only runs on testnet")
	const deploymentPath = env("MUNIS_DEPLOYMENT", new URL(`../../deployments/${network}.json`, import.meta.url).pathname)
	const deployment = JSON.parse(readFileSync(deploymentPath, "utf8")) as Deployment
	// The issuer's secret key: only ever read from the environment, never logged or returned.
	const issuerKeypair = Keypair.fromSecret(env("ISSUER_SECRET"))
	if (issuerKeypair.publicKey() !== deployment.issuer) {
		throw new Error(`ISSUER_SECRET is for ${issuerKeypair.publicKey()}, deployment expects ${deployment.issuer}`)
	}
	return {
		deployment,
		issuerKeypair,
		port: Number(env("PORT", "8787")),
		allowedOrigin: env("ALLOWED_ORIGIN", "*"),
		store: env("ISSUER_STORE", "file") as "file" | "upstash",
		dataDir: env("ISSUER_DATA_DIR", new URL("../data", import.meta.url).pathname),
		limits: {
			credentialsPerIpPerHour: Number(env("LIMIT_CREDENTIALS_PER_IP_HOUR", "10")),
			credentialsPerHour: Number(env("LIMIT_CREDENTIALS_PER_HOUR", "200")),
			faucetAmount: BigInt(env("FAUCET_AMOUNT", "1000")),
		},
	}
}
export type Config = ReturnType<typeof loadConfig>
