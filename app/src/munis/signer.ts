// A wallet that can sign transactions: Stellar Wallets Kit (extensions) or a demo wallet,
// a throwaway testnet keypair kept in this browser tab (sessionStorage) and funded by Friendbot.
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk"
import { StellarWalletsKit } from "@creit.tech/stellar-wallets-kit"
import { connectWallet, disconnectWallet } from "@stellar-scaffold/app-lib"
import { deployment } from "./config"

export type SignTx = (xdr: string, opts?: { networkPassphrase?: string; address?: string }) => Promise<{ signedTxXdr: string; signerAddress?: string }>

export type Signer = { kind: "kit" | "demo"; address: string; signTransaction: SignTx }

const DEMO_KEY = "munis-demo-wallet"

export function demoSigner(fresh = false): Signer {
	let secret = fresh ? undefined : sessionStorage.getItem(DEMO_KEY)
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

export async function kitSigner(): Promise<Signer> {
	await connectWallet()
	const { address } = await StellarWalletsKit.getAddress()
	return {
		kind: "kit",
		address,
		signTransaction: (xdr, opts) =>
			StellarWalletsKit.signTransaction(xdr, { networkPassphrase: deployment.networkPassphrase, address, ...opts }),
	}
}

export async function disconnect(s: Signer) {
	if (s.kind === "kit") await disconnectWallet()
	else sessionStorage.removeItem(DEMO_KEY)
}

export async function accountExists(address: string) {
	const r = await fetch(`https://horizon-testnet.stellar.org/accounts/${address}`)
	return r.ok
}

export async function fundWithFriendbot(address: string) {
	const r = await fetch(`https://friendbot.stellar.org/?addr=${address}`)
	if (!r.ok && !(await accountExists(address))) throw new Error("Friendbot could not fund this account, try again")
}
