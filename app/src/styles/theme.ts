export type Theme = "light" | "dark"

const KEY = "munis-theme"

/** Saved choice, else dark. */
export function initialTheme(): Theme {
	return localStorage.getItem(KEY) === "light" ? "light" : "dark"
}

export function applyTheme(t: Theme, save = true) {
	document.documentElement.dataset.theme = t
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute("content", t === "dark" ? "#000000" : "#f4f4f2")
	if (save) localStorage.setItem(KEY, t)
}
