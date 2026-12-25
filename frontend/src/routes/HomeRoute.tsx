import { useState } from "react";
import { useNavigate } from "react-router";
import { createFamily } from "../api";
import { errorMessage } from "../components/browser";

export function HomeRoute() {
	const navigate = useNavigate();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	async function createSpace() {
		setBusy(true);
		setError("");
		try {
			const { familyToken } = await createFamily();
			navigate(`/family/${familyToken}`);
		} catch (err) {
			setError(errorMessage(err));
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="home-page">
			<header className="brand-lockup">
				<span className="brand-mark" aria-hidden="true">
					य
				</span>
				<span>Yaadein</span>
			</header>
			<section className="home-hero">
				<div className="hero-copy">
					<p className="eyebrow">A family album that listens</p>
					<h1>
						Every photo has a story.
						<br />
						<em>Let’s keep yours.</em>
					</h1>
					<p className="hero-description">
						Share a photograph with someone you love. We’ll help
						them tell the story behind it, in their own voice.
					</p>
					<button
						className="button button-primary"
						onClick={() => void createSpace()}
						disabled={busy}
					>
						{busy
							? "Creating your space…"
							: "Create a family space"}{" "}
						<span aria-hidden="true">↗</span>
					</button>
					{error && (
						<p className="inline-error" role="alert">
							{error}
						</p>
					)}
					<p className="privacy-note">
						<span aria-hidden="true">✳</span> No accounts or
						passwords. Just your family.
					</p>
				</div>
				<div
					className="hero-album"
					aria-label="Illustration of a family photo album"
				>
					<div className="album-paper">
						<span className="photo-sun" />
						<span className="photo-hill photo-hill-back" />
						<span className="photo-hill photo-hill-front" />
						<div className="photo-people">
							<i />
							<i />
							<i />
						</div>
						<span className="album-caption">
							one summer, long ago
						</span>
					</div>
					<div className="album-sticker">
						some things
						<br />
						stay with us
					</div>
					<div className="album-flower" aria-hidden="true">
						✿
					</div>
				</div>
			</section>
			<footer className="home-footer">
				<span>Made for the stories we almost forgot.</span>
				<span>आपकी यादें, आपकी आवाज़</span>
			</footer>
		</main>
	);
}
