import { useState } from "react"
import { REPO } from "../content"
import s from "./Footer.module.css"

const COMMAND = `git clone ${REPO}`

/** The clone command with a copy button. */
export function CloneBox() {
	const [label, setLabel] = useState("Copy")
	const copy = () =>
		navigator.clipboard.writeText(COMMAND).then(
			() => setLabel("Copied"),
			() => setLabel("Copy failed"),
		)

	return (
		<div className={s.clone}>
			<code className={s.command}>{COMMAND}</code>
			<button type="button" className={s.copy} onClick={() => void copy()}>
				{label}
			</button>
		</div>
	)
}
