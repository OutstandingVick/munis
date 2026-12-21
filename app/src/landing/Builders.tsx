import { IconArrowUpRight, IconTerminal2 } from "@tabler/icons-react"
import { REPO } from "./content"
import s from "./Landing.module.css"
import { Section } from "./Section"

// Excerpt of contracts/munis_identity_verifier: the hook the OZ RWA token calls.
const CODE = `pub fn verify_identity(env: Env, account: Address) {
    let (registry, policy_id) = Self::config(env.clone());
    if !MunisRegistryClient::new(&env, &registry)
        .is_eligible(&account, &policy_id)
    {
        panic_with_error!(&env, Error::NotEligible);
    }
}`

const POINTS = [
	"Unmodified OpenZeppelin RWA token and compliance contracts",
	"One identity verifier per (token, policy)",
	"Policies: maximum birth year, a country set and a minimum tier",
	"Issuer root history, expiry and revocation in the registry",
]

export function Builders() {
	return (
		<Section
			id="builders"
			label="For builders"
			title={
				<>
					One contract between your token and{" "}
					<span className={s.serif}>privacy</span>.
				</>
			}
		>
			<div className={s.builders}>
				<ul className={s.points}>
					{POINTS.map((p) => (
						<li key={p}>{p}</li>
					))}
					<li>
						<a href={`${REPO}/blob/main/docs/integration-notes.md`}>
							Read the integration notes <IconArrowUpRight size={16} />
						</a>
					</li>
				</ul>
				<figure className={s.code}>
					<figcaption>
						<IconTerminal2 size={16} /> munis_identity_verifier/src/lib.rs
					</figcaption>
					<pre>{CODE}</pre>
				</figure>
			</div>
		</Section>
	)
}
