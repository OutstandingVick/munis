import { Nav } from "./Nav"
import { Hero } from "./Hero"
import s from "./Landing.module.css"

export default function Landing() {
	return <main className={s.page}>
			<Nav />
			<Hero />
		</main>
}
