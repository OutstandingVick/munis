import { useEffect, useRef } from "react"

const CHARS = "0123456789abcdef"
const CELL_W = 15
const CELL_H = 20
const FRAME_MS = 80

/** Soft light sources, in fractions of the canvas size. */
const LIGHTS = [
	{ x: 0.78, y: 0.2, rx: 0.34, ry: 0.55, color: "--brand-purple", speed: 1 },
	{ x: 0.42, y: 0.95, rx: 0.45, ry: 0.4, color: "--brand-purple", speed: 0.7 },
	{ x: 1, y: 0.85, rx: 0.32, ry: 0.5, color: "--brand-orange", speed: 0.8 },
]

/** Scatters neighbouring cells so the digits show no pattern. */
function hash(col: number, row: number) {
	const h = Math.imul(col + 1, 374761393) ^ Math.imul(row + 1, 668265263)
	return Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
}

/** Decorative hex digits lit by drifting purple and orange light. */
export function HashField({ className }: { className?: string }) {
	const ref = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const canvas = ref.current
		const ctx = canvas?.getContext("2d")
		if (!canvas || !ctx) return
		const still = matchMedia("(prefers-reduced-motion: reduce)").matches
		let raf = 0
		let last = -FRAME_MS
		let width = 0
		let height = 0

		const draw = (ms: number) => {
			const t = ms / 4000
			const style = getComputedStyle(canvas)
			ctx.clearRect(0, 0, width, height)
			ctx.font = `12px ${style.fontFamily}`
			const lights = LIGHTS.map((l, i) => ({
				...l,
				color: style.getPropertyValue(l.color),
				cx: (l.x + 0.05 * Math.sin(t * l.speed + i * 2)) * width,
				cy: (l.y + 0.07 * Math.cos(t * l.speed + i)) * height,
			}))
			for (let row = 0; row * CELL_H < height; row++) {
				for (let col = 0; col * CELL_W < width; col++) {
					const x = col * CELL_W
					const y = row * CELL_H
					let best = 0
					let color = ""
					for (const l of lights) {
						const dx = (x - l.cx) / (l.rx * width)
						const dy = (y - l.cy) / (l.ry * height)
						const glow = Math.max(0, 1 - dx * dx - dy * dy)
						if (glow > best) {
							best = glow
							color = l.color
						}
					}
					if (best < 0.04) continue
					// A stable value per cell; a few cells change on each tick.
					const seed = hash(col, row) % 97
					const tick = Math.floor(t * 2 + seed / 12)
					ctx.globalAlpha = best * (0.25 + (seed % 7) / 10)
					ctx.fillStyle = color
					ctx.fillText(CHARS[(seed * 7 + tick * 5) % 16] ?? "0", x, y + 14)
				}
			}
			ctx.globalAlpha = 1
		}

		const loop = (ms: number) => {
			if (ms - last >= FRAME_MS) {
				last = ms
				draw(ms)
			}
			raf = requestAnimationFrame(loop)
		}

		const resize = new ResizeObserver(() => {
			const ratio = Math.min(devicePixelRatio, 2)
			width = canvas.clientWidth
			height = canvas.clientHeight
			canvas.width = width * ratio
			canvas.height = height * ratio
			ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
			draw(performance.now())
		})
		resize.observe(canvas)

		// Animate only while on screen.
		const visible = new IntersectionObserver(([entry]) => {
			cancelAnimationFrame(raf)
			if (entry?.isIntersecting && !still) raf = requestAnimationFrame(loop)
		})
		visible.observe(canvas)

		// Repaint when the theme changes, even with motion off.
		const theme = new MutationObserver(() => draw(performance.now()))
		theme.observe(document.documentElement, { attributeFilter: ["data-theme"] })

		return () => {
			cancelAnimationFrame(raf)
			resize.disconnect()
			visible.disconnect()
			theme.disconnect()
		}
	}, [])

	return <canvas ref={ref} className={className} aria-hidden="true" />
}
