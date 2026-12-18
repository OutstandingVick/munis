// A wallet that can sign transactions: Stellar Wallets Kit (browser extensions) or a demo wallet,
// a throwaway testnet keypair kept in this browser tab (sessionStorage) and funded by Friendbot.
import {
	type Networks,
	StellarWalletsKit,
} from "@creit.tech/stellar-wallets-kit"
import { defaultModules } from "@creit.tech/stellar-wallets-kit/modules/utils"
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk"
import { deployment } from "./config"

export type SignTx = (
	xdr: string,
	opts?: { networkPassphrase?: string; address?: string },
) => Promise<{ signedTxXdr: string; signerAddress?: string }>

export type Signer = {
	kind: "kit" | "demo"
	address: string
	signTransaction: SignTx
}

const DEMO_KEY = "munis-demo-wallet"
const HORIZON = "https://horizon-testnet.stellar.org"

let kitReady = false
function kit() {
	if (!kitReady) {
		StellarWalletsKit.init({
			network: deployment.networkPassphrase as Networks,
			modules: defaultModules(),
		})
		kitReady = true
	}
	return StellarWalletsKit
}

export function demoSigner(): Signer {
	let secret = sessionStorage.getItem(DEMO_KEY)
	if (!secret) {
		secret = Keypair.random().secret()
		sessionStorage.setItem(DEMO_KEY, secret)
	}
	const kp = Keypair.fromSecret(secret)
	return {
		kind: "demo",
		address: kp.publicKey(),
		signTransaction: async (xdr) => {
			const tx = TransactionBuilder.fromXDR(xdr, deployment.networkPassphrase)
			tx.sign(kp)
			return { signedTxXdr: tx.toXDR(), signerAddress: kp.publicKey() }
		},
	}
}

/** Open the wallet picker. Rejects if the wallet isn't on testnet. */
export async function kitSigner(): Promise<Signer> {
	const k = kit()
	await k.authModal()
	const { address } = await k.getAddress()
	const net = await k.getNetwork().catch(() => undefined)
	if (net && net.networkPassphrase !== deployment.networkPassphrase) {
		throw new Error(
			"Your wallet is not on Testnet. Switch it to Testnet and connect again.",
		)
	}
	return {
		kind: "kit",
		address,
		signTransaction: (xdr, opts) =>
			k.signTransaction(xdr, {
				networkPassphrase: deployment.networkPassphrase,
				address,
				...opts,
			}),
	}
}

export async function disconnect(s: Signer) {
	if (s.kind === "kit") await kit().disconnect()
	else sessionStorage.removeItem(DEMO_KEY)
}

export async function accountExists(address: string) {
	return (await fetch(`${HORIZON}/accounts/${address}`)).ok
}

export async function fundWithFriendbot(address: string) {
	const r = await fetch(`https://friendbot.stellar.org/?addr=${address}`)
	if (!r.ok && !(await accountExists(address)))
		throw new Error("Friendbot could not fund this account, try again")
}
