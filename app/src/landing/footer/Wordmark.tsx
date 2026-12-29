import s from "./Footer.module.css"
import { MARK_PATH, WORD_PATH } from "./wordmarkPath"

// Where the light sits until a pointer moves it.
const REST = { x: 800, y: 110 }

/** Decorative outlined logo across the full width of the footer. */
export function Wordmark() {
	return (
		<svg className={s.wordmark} viewBox="0 2 954 202" aria-hidden="true">
			<defs>
				<radialGradient
					id="wordmark-light"
					gradientUnits="userSpaceOnUse"
					cx={REST.x}
					cy={REST.y}
					r="240"
				>
					<stop className={s.lightCore} />
					<stop className={s.lightMid} offset="0.45" />
					<stop className={s.lightEdge} offset="1" />
				</radialGradient>
			</defs>
			<path className={s.outline} d={MARK_PATH} />
			<path className={s.outline} d={WORD_PATH} />
			<path className={s.lit} d={MARK_PATH} />
			<path className={s.lit} d={WORD_PATH} />
		</svg>
	)
}
