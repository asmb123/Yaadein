import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { BrowserRouter, Routes, Route } from "react-router";
import { HomeRoute } from "./routes/HomeRoute";
import { FamilyRoute } from "./routes/FamilyRoute";
import { ElderRoute } from "./routes/ElderRoute";
import { NotFoundRoute } from "./routes/NotFoundRoute";

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<BrowserRouter>
			<Routes>
				<Route path="/" element={<HomeRoute />} />
				<Route path="/family/:familyToken" element={<FamilyRoute />} />
				<Route path="/family/:familyToken/stories/:storyId" element={<FamilyRoute />} />
				<Route path="/elder/:elderToken" element={<ElderRoute />} />
				<Route path="*" element={<NotFoundRoute />} />
			</Routes>
		</BrowserRouter>
	</StrictMode>,
);
