import { IconMoon, IconSun } from "@tabler/icons-react"
import { useState } from "react"
import { applyTheme, initialTheme, type Theme } from "../styles/theme"
import s from "./Flow.module.css"

export function ThemeToggle() {
	const [theme, setTheme] = useState<Theme>(initialTheme)
	const next = theme === "dark" ? "light" : "dark"
	return (
		<button
			className={s.iconBtn}
			aria-label={`Switch to ${next} mode`}
			title={`Switch to ${next} mode`}
			onClick={() => {
				applyTheme(next)
				setTheme(next)
			}}
		>
			{theme === "dark" ? <IconSun size={18} /> : <IconMoon size={18} />}
		</button>
	)
}
