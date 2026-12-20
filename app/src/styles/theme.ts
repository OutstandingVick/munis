export type Theme = "light" | "dark"

const KEY = "munis-theme"

/** Saved choice, else the system preference. */
export function initialTheme(): Theme {
	const saved = localStorage.getItem(KEY)
	if (saved === "light" || saved === "dark") return saved
	return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

export function applyTheme(t: Theme, save = true) {
	document.documentElement.dataset.theme = t
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute("content", t === "dark" ? "#0e0e10" : "#f4f4f2")
	if (save) localStorage.setItem(KEY, t)
}
