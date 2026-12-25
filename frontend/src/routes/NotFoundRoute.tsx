import { useNavigate } from "react-router";

export function NotFoundRoute() {
	const navigate = useNavigate();
	return (
		<main className="loading-page">
			<span className="brand-mark" aria-hidden="true">
				य
			</span>
			<h1>This family link doesn’t look right.</h1>
			<button
				className="button button-primary"
				onClick={() => navigate("/")}
			>
				Go to Yaadein
			</button>
		</main>
	);
}
