import { Builders } from "./Builders"
import { Compare } from "./Compare"
import { Cta } from "./Cta"
import { Faq } from "./Faq"
import { Footer } from "./Footer"
import { Hero } from "./Hero"
import { HowItWorks } from "./HowItWorks"
import s from "./Landing.module.css"
import { Nav } from "./Nav"
import { PassCard } from "./PassCard"
import { Problem } from "./Problem"
import { Stats } from "./Stats"
import { Strip } from "./Strip"
import { UseCases } from "./UseCases"

export default function Landing() {
	return (
		<main className={s.shell}>
			<div className={s.page}>
				<Nav />
				<Hero />
				<PassCard />
				<Strip />
				<Problem />
				<HowItWorks />
				<Compare />
				<Stats />
				<UseCases />
				<Builders />
				<Faq />
				<Cta />
				<Footer />
			</div>
		</main>
	)
}
