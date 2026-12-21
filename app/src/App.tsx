import { lazy, Suspense } from "react"
import { Route, Routes } from "react-router-dom"
import Landing from "./landing/Landing"

// The demo pulls in the prover and Stellar SDK, so load it only on /app.
const FlowPage = lazy(() => import("./flow/FlowPage"))
const Bench = lazy(() => import("./pages/Bench"))

function App() {
	return (
		<Suspense fallback={null}>
			<Routes>
				<Route path="/" element={<Landing />} />
				<Route path="/app" element={<FlowPage />} />
				<Route path="/bench" element={<Bench />} />
			</Routes>
		</Suspense>
	)
}

export default App
