// Deployment, issuer and link helpers. Contract IDs come from deployments/testnet.json.
import deployment from "../../../deployments/testnet.json"

export { deployment }
/** The issuer API: same origin (Vercel functions in production, the Vite proxy in dev). */
export const ISSUER_URL: string =
	(import.meta.env.PUBLIC_ISSUER_URL as string | undefined) ?? "/api"

const EXPERT = `https://stellar.expert/explorer/${deployment.network}`
export const txLink = (hash: string) => `${EXPERT}/tx/${hash}`
export const contractLink = (id: string) => `${EXPERT}/contract/${id}`
export const accountLink = (id: string) => `${EXPERT}/account/${id}`

/** Phase 0 deployment of the standard OpenZeppelin RWA identity stack (see docs/testnet.md). */
export const STANDARD_SEP57 = {
	token: "CDR462AZT6U6BRSMKCNFP3NCUBNB74LKNZ4DVTBCRWBQTD7SW4HA22J7",
	identityVerifier: "CA6XI55NPUG6TDFOBXEJZYCUXCA3LCFHUROONGPGB4G6X24UUJBJUJ6N",
	identityRegistry: "CAPPZ6IWFR424S6E54KNUBSRVELRTPA3ZMMFL7AKTBQJMWEIKKTQI3SB",
	claimTopicsAndIssuers:
		"CDFXUJR7F6BXFW5V77ZQQT5DJXUF2QFZ3GA45J2UJJPWF2BFBHZFXN2G",
}

/** ISO 3166-1 numeric codes offered in the form. */
export const COUNTRIES: { code: number; name: string }[] = [
	{ code: 566, name: "Nigeria" },
	{ code: 826, name: "United Kingdom" },
	{ code: 276, name: "Germany" },
	{ code: 250, name: "France" },
	{ code: 756, name: "Switzerland" },
	{ code: 840, name: "United States" },
	{ code: 392, name: "Japan" },
	{ code: 76, name: "Brazil" },
]
export const countryName = (code: number) =>
	COUNTRIES.find((c) => c.code === code)?.name ?? `#${code}`
