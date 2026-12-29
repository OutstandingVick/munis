// Vercel function: the MOCK KYC issuer API (/api/health, /api/policy, /api/path, /api/credential, /api/faucet).
// Same Hono app as the local server (issuer/src/server.ts). Env vars: see .env.example.
import { createIssuerApp } from "../issuer/src/instance.js"

const { app } = createIssuerApp()

export default { fetch: app.fetch }
