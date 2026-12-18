import { serve } from "@hono/node-server"
import { loadConfig } from "./config.js"
import { Chain } from "./chain.js"
import { Issuer } from "./issuer.js"
import { makeStore } from "./store.js"
import { makeApp } from "./app.js"

const cfg = loadConfig()
const issuer = new Issuer(cfg, makeStore(cfg.store, cfg.dataDir), new Chain(cfg.deployment, cfg.issuerKeypair))
await issuer.policyInfo() // fail fast if the policy doesn't match the deployment
serve({ fetch: makeApp(issuer).fetch, port: cfg.port })
console.log(`MOCK issuer for ${cfg.deployment.issuer} on :${cfg.port} (${cfg.deployment.network}, store=${cfg.store})`)
