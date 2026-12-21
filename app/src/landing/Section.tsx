import { type ReactNode } from "react"
import s from "./Landing.module.css"

/** Section shell: uppercase label, headline with an optional serif word, body. */
export function Section({
	id,
	label,
	title,
	lede,
	children,
}: {
	id?: string
	label: string
	title: ReactNode
	lede?: ReactNode
	children: ReactNode
}) {
	return (
		<section id={id} className={s.section}>
			<div className={s.eyebrow}>{label}</div>
			<h2 className={s.h2}>{title}</h2>
			{lede && <p className={s.sectionLede}>{lede}</p>}
			{children}
		</section>
	)
}
