import { DEMO } from "../content"

export type FooterLink = { label: string; href: string }

export const PRODUCT: FooterLink[] = [
	{ label: "Try the demo", href: DEMO },
	{ label: "How it works", href: "#how" },
	{ label: "Why Munis", href: "#why" },
	{ label: "For builders", href: "#builders" },
	{ label: "FAQ", href: "#faq" },
]
