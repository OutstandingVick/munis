import {
	IconAlertTriangle,
	IconArrowUpRight,
	IconCheck,
} from "@tabler/icons-react"
import { type ReactNode } from "react"
import { txLink } from "../munis/config"
import { type MunisError } from "../munis/errors"
import s from "./Flow.module.css"

export const TxLink = ({
	hash,
	label = "View transaction",
}: {
	hash?: string
	label?: string
}) =>
	hash ? (
		<a className={s.tx} href={txLink(hash)} target="_blank" rel="noreferrer">
			{label} <IconArrowUpRight size={14} stroke={2} />{" "}
			<code>{hash.slice(0, 10)}…</code>
		</a>
	) : null

export const ErrorBox = ({ error }: { error?: MunisError }) =>
	error ? (
		<div className={s.error} role="alert">
			<IconAlertTriangle size={18} stroke={1.75} />
			<strong>{error.message}</strong> <code>{error.name}</code>
		</div>
	) : null

export function Card({
	n,
	title,
	done,
	active,
	children,
}: {
	n: number
	title: string
	done?: boolean
	active?: boolean
	children: ReactNode
}) {
	return (
		<section
			className={`${s.card} ${active ? s.active : ""} ${done ? s.done : ""}`}
		>
			<h2>
				<span className={s.num}>
					{done ? <IconCheck size={16} stroke={2.5} /> : n}
				</span>{" "}
				{title}
			</h2>
			{(active || done) && <div className={s.body}>{children}</div>}
		</section>
	)
}

export const short = (a: string, n = 6) =>
	a.length > 2 * n + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a
