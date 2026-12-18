// Local issuer server (npm run demo:local). In production the same app runs as a Vercel function (api/).
import { serve } from "@hono/node-server"
import { createIssuerApp } from "./instance.js"

const { cfg, issuer, app } = createIssuerApp()
await issuer.policyInfo() // fail fast if the policy doesn't match the deployment
serve({ fetch: app.fetch, port: cfg.port })
console.log(
	`MOCK issuer for ${cfg.deployment.issuer} on :${cfg.port}/api (store=${cfg.store})`,
)
