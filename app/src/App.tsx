import { Route, Routes } from "react-router-dom"
import FlowPage from "./flow/FlowPage"
import Debug from "./pages/Debug"
import Bench from "./pages/Bench"

function App() {
	return (
		<Routes>
			<Route path="/" element={<FlowPage />} />
			<Route path="/bench" element={<Bench />} />
			<Route path="/debug" element={<Debug />} />
			<Route path="/debug/:contractName" element={<Debug />} />
		</Routes>
	)
}

export default App
