// One issuer per process (or per warm serverless instance).
import { makeApp } from "./app.js"
import { Chain } from "./chain.js"
import { loadConfig } from "./config.js"
import { Issuer } from "./issuer.js"
import { makeStore } from "./store.js"

export function createIssuerApp() {
	const cfg = loadConfig()
	const issuer = new Issuer(
		cfg,
		makeStore(cfg.store, cfg.dataDir),
		new Chain(cfg.deployment, cfg.issuerKeypair),
	)
	return { cfg, issuer, app: makeApp(issuer) }
}
