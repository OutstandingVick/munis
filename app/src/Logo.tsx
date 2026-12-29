import { LOGO_HEIGHT, LOGO_WIDTH, MARK_PATH, WORD_PATH } from "./logoPaths"

/** The Munis logo: the cut-block "m" and the drawn wordmark, in the text colour. */
export function Logo({ height = 24 }: { height?: number }) {
	return (
		<svg
			height={height}
			width={(height * LOGO_WIDTH) / LOGO_HEIGHT}
			viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`}
			fill="currentColor"
			role="img"
			aria-label="Munis"
		>
			<path d={MARK_PATH} />
			<path d={WORD_PATH} />
		</svg>
	)
}
