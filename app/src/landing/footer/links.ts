import { contractLink, deployment } from "../../munis/config"
import { DEMO, REPO } from "../content"

export type FooterLink = { label: string; href: string }

export const PRODUCT: FooterLink[] = [
	{ label: "Try the demo", href: DEMO },
	{ label: "How it works", href: "#how" },
	{ label: "Why Munis", href: "#why" },
	{ label: "For builders", href: "#builders" },
	{ label: "FAQ", href: "#faq" },
]
const file = (path: string) => `${REPO}/blob/main/${path}`

export const DEVELOPERS: FooterLink[] = [
	{ label: "Source code", href: REPO },
	{ label: "Integration notes", href: file("docs/integration-notes.md") },
	{ label: "Testnet record", href: file("docs/testnet.md") },
	{ label: "Costs and limits", href: file("docs/costs.md") },
	{ label: "Guide for AI agents", href: file("AGENTS.md") },
	{ label: "Build status", href: `${REPO}/actions` },
]
const { contracts } = deployment

export const CONTRACTS: FooterLink[] = [
	{ label: "Registry", href: contractLink(contracts.registry) },
	{
		label: "Identity verifier",
		href: contractLink(contracts.identityVerifier),
	},
	{ label: "Compliance", href: contractLink(contracts.compliance) },
	{ label: "MTB token", href: contractLink(contracts.token) },
	{ label: "Demo pool", href: contractLink(contracts.pool) },
]
