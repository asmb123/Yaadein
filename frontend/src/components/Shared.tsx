export function FamilyHeader({ onHome }: { onHome: () => void }) {
	return (
		<header className="family-header">
			<button className="brand-lockup" onClick={onHome}>
				<span className="brand-mark" aria-hidden="true">
					य
				</span>
				<span>Yaadein</span>
			</button>
			<span className="family-header-note">
				A little more of your family, kept.
			</span>
		</header>
	);
}

export function ElderMessage({
	icon,
	title,
	body,
	action,
	onAction,
}: {
	icon: string;
	title: string;
	body: string;
	action: string;
	onAction: () => void;
}) {
	return (
		<section className="elder-panel elder-message">
			<span className="elder-flower" aria-hidden="true">
				{icon}
			</span>
			<h1>{title}</h1>
			<p>{body}</p>
			<button className="elder-button" onClick={onAction}>
				{action} <span aria-hidden="true">→</span>
			</button>
		</section>
	);
}

export function LoadingPage({ label }: { label: string }) {
	return (
		<main className="loading-page">
			<span className="brand-mark" aria-hidden="true">
				य
			</span>
			<p>{label}</p>
		</main>
	);
}

export function ErrorPage({
	message,
	onRetry,
}: {
	message: string;
	onRetry: () => void;
}) {
	return (
		<main className="loading-page">
			<span className="brand-mark" aria-hidden="true">
				!
			</span>
			<h1>We couldn’t open this album.</h1>
			<p>{message}</p>
			<button className="button button-primary" onClick={onRetry}>
				Try again
			</button>
		</main>
	);
}
