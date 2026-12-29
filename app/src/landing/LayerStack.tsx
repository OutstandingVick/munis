import { type Icon } from "@tabler/icons-react"
import s from "./Landing.module.css"

/** Decorative stack of plates, one per step; the active one lifts and lights up. */
export function LayerStack({
	icons,
	active,
}: {
	icons: Icon[]
	active: number
}) {
	return (
		<div className={s.stack} aria-hidden="true">
			{icons.map((Icon, i) => (
				<div
					key={i}
					className={`${s.plate} ${i === active ? s.plateOn : ""}`}
					style={{ top: i * 108, zIndex: icons.length - i }}
				>
					<Icon size={72} stroke={1} />
				</div>
			))}
		</div>
	)
}
