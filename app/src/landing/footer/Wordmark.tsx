import s from "./Footer.module.css"
import { MARK_PATH, WORD_PATH } from "./wordmarkPath"

/** Decorative outlined logo across the full width of the footer. */
export function Wordmark() {
	return (
		<svg className={s.wordmark} viewBox="0 2 954 202" aria-hidden="true">
			<path className={s.outline} d={MARK_PATH} />
			<path className={s.outline} d={WORD_PATH} />
		</svg>
	)
}
