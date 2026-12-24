import { IconMenu2, IconX } from "@tabler/icons-react"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { DEMO, SECTIONS } from "./content"
import s from "./Landing.module.css"

/** Section links for screens too narrow to show them in the nav bar. */
export function NavMenu() {
	const [open, setOpen] = useState(false)
	const root = useRef<HTMLDivElement>(null)
	const button = useRef<HTMLButtonElement>(null)

	useEffect(() => {
		if (!open) return
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return
			setOpen(false)
			button.current?.focus()
		}
		const onPointer = (e: PointerEvent) => {
			if (!root.current?.contains(e.target as Node)) setOpen(false)
		}
		document.addEventListener("keydown", onKey)
		document.addEventListener("pointerdown", onPointer)
		return () => {
			document.removeEventListener("keydown", onKey)
			document.removeEventListener("pointerdown", onPointer)
		}
	}, [open])

	const close = () => setOpen(false)
	return (
		<div ref={root} className={s.menu}>
			<button
				ref={button}
				type="button"
				className={s.iconLink}
				aria-label={open ? "Close menu" : "Open menu"}
				aria-expanded={open}
				aria-controls="nav-menu"
				onClick={() => setOpen(!open)}
			>
				{open ? <IconX size={18} /> : <IconMenu2 size={18} />}
			</button>
			<div id="nav-menu" className={s.menuPanel} hidden={!open}>
				{SECTIONS.map(({ href, label }) => (
					<a key={href} href={href} onClick={close}>
						{label}
					</a>
				))}
				<Link to={DEMO}>Try the demo</Link>
			</div>
		</div>
	)
}
