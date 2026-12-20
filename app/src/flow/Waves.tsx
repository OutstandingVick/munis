import s from "./Flow.module.css"

/** Decorative sound-wave lines behind the hero. */
export function Waves() {
	const lines = Array.from({ length: 14 }, (_, i) => {
		const a = 10 + i * 3
		const y = 40 + i * 14
		return `M0 ${y} C 120 ${y - a}, 240 ${y + a}, 360 ${y} S 600 ${y - a}, 720 ${y}`
	})
	return (
		<svg className={s.waves} viewBox="0 0 720 260" aria-hidden>
			{lines.map((d) => (
				<path key={d} d={d} fill="none" stroke="var(--wave)" strokeWidth="1" />
			))}
		</svg>
	)
}
