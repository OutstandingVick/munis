/** The Munis mark: a purple shield around an orange "m". */
export function LogoMark({ size = 26 }: { size?: number }) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 146 148"
			fill="none"
			strokeWidth={15}
			aria-hidden="true"
		>
			<path
				stroke="var(--brand-purple)"
				d="M8 46A38 38 0 0 1 46 8H100A38 38 0 0 1 138 46V78C138 108 112 128 73 140C34 128 8 108 8 78Z"
			/>
			<path
				stroke="var(--brand-orange)"
				d="M41 90V56A16 16 0 0 1 73 56V104M73 56A16 16 0 0 1 105 56V90"
			/>
		</svg>
	)
}
