import { Nav } from "./Nav"
import { Hero } from "./Hero"
import { PassCard } from "./PassCard"
import { Strip } from "./Strip"
import s from "./Landing.module.css"

export default function Landing() {
	return <main className={s.page}>
			<Nav />
			<Hero />
			<PassCard />
			<Strip />
		</main>
}
