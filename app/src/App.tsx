import { Route, Routes } from "react-router-dom"
import FlowPage from "./flow/FlowPage"
import Bench from "./pages/Bench"

function App() {
	return (
		<Routes>
			<Route path="/" element={<FlowPage />} />
			<Route path="/bench" element={<Bench />} />
		</Routes>
	)
}

export default App
