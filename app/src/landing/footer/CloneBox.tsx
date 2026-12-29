import { useEffect, useState } from "react"
import { REPO } from "../content"
import s from "./Footer.module.css"

const COMMAND = `git clone ${REPO}`

/** The clone command with a copy button. */
export function CloneBox() {
	const [label, setLabel] = useState("Copy")
	useEffect(() => {
		if (label === "Copy") return
		const id = setTimeout(() => setLabel("Copy"), 2000)
		return () => clearTimeout(id)
	}, [label])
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
			<span className={s.srOnly} role="status">
				{label === "Copy" ? "" : label}
			</span>
		</div>
	)
}
