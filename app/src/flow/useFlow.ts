// State of the guided demo flow, shared by all steps.
import { useCallback, useState } from "react"
import { MunisError } from "../munis/errors"
import { type PolicyInfo } from "../munis/issuerApi"
import { type Signer } from "../munis/signer"
import { type IssuedCredential, type Groth16Proof } from "../munis/zk"

export type Proved = {
	proof: Groth16Proof
	publicSignals: string[]
	ms: number
}

export type FlowState = {
	signer?: Signer
	policy?: PolicyInfo
	secret?: bigint
	issued?: IssuedCredential
	proved?: Proved
	proveTx?: string
	renewTx?: string
	faucetTx?: string
	depositTx?: string
}

export function useFlow() {
	const [state, setState] = useState<FlowState>({})
	const [busy, setBusy] = useState<string>()
	const [error, setError] = useState<MunisError>()
	const update = useCallback(
		(p: Partial<FlowState>) => setState((s) => ({ ...s, ...p })),
		[],
	)

	/** Run an action with a busy label; failures become a named error shown to the user. */
	const run = useCallback(async (label: string, fn: () => Promise<void>) => {
		setBusy(label)
		setError(undefined)
		try {
			await fn()
		} catch (e) {
			setError(
				e instanceof MunisError
					? e
					: new MunisError("Error", e instanceof Error ? e.message : String(e)),
			)
		} finally {
			setBusy(undefined)
		}
	}, [])

	const step = !state.signer
		? 0
		: !state.issued
			? 1
			: !state.proveTx
				? 2
				: !state.depositTx
					? 3
					: 4
	return { state, update, busy, error, setError, run, step }
}
export type Flow = ReturnType<typeof useFlow>
