import s from "./Footer.module.css"
import { useSystemStatus } from "./useSystemStatus"

const TEXT = {
	checking: "Checking systems",
	up: "All systems operational",
	down: "Some systems are not responding",
}

export function SystemStatus() {
	const status = useSystemStatus()
	return (
		<span className={s.status} data-status={status} role="status">
			{TEXT[status]}
		</span>
	)
}
