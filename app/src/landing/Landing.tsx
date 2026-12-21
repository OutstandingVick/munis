import { Nav } from "./Nav"
import { Hero } from "./Hero"
import { PassCard } from "./PassCard"
import { Strip } from "./Strip"
import { Problem } from "./Problem"
import { HowItWorks } from "./HowItWorks"
import { Compare } from "./Compare"
import { Stats } from "./Stats"
import { Attacks } from "./Attacks"
import { UseCases } from "./UseCases"
import { Builders } from "./Builders"
import { Faq } from "./Faq"
import { Cta } from "./Cta"
import { Footer } from "./Footer"
import s from "./Landing.module.css"

export default function Landing() {
	return <main className={s.page}>
			<Nav />
			<Hero />
			<PassCard />
			<Strip />
			<Problem />
			<HowItWorks />
			<Compare />
			<Stats />
			<Attacks />
			<UseCases />
			<Builders />
			<Faq />
			<Cta />
			<Footer />
		</main>
}
