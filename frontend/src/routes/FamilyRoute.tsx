import {
	useEffect,
	useRef,
	useState,
	type ChangeEvent,
	type FormEvent,
} from "react";
import { useNavigate, useParams } from "react-router";
import {
	createQuestion,
	getFamilyInfo,
	getStories,
	getStory,
	uploadPhoto,
	type FamilySpace,
	type Story,
} from "../api";
import { ErrorPage, FamilyHeader, LoadingPage } from "../components/Shared";
import {
	compressPhoto,
	errorMessage,
	formatDate,
	supportedAudioType,
} from "../components/browser";

export function FamilyRoute() {
	const { familyToken = "", storyId } = useParams();
	const navigate = useNavigate();
	const [family, setFamily] = useState<FamilySpace | null>(null);
	const [stories, setStories] = useState<Story[]>([]);
	const [story, setStory] = useState<Story | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [notice, setNotice] = useState("");
	const [caption, setCaption] = useState("");
	const [photoFile, setPhotoFile] = useState<File | null>(null);
	const [previewUrl, setPreviewUrl] = useState("");
	const [uploading, setUploading] = useState(false);
	const [questionText, setQuestionText] = useState("");
	const [questionAudio, setQuestionAudio] = useState<Blob | null>(null);
	const [recordingQuestion, setRecordingQuestion] = useState(false);
	const [sendingQuestion, setSendingQuestion] = useState(false);
	const questionStream = useRef<MediaStream | null>(null);
	const questionRecorder = useRef<MediaRecorder | null>(null);
	const questionParts = useRef<Blob[]>([]);

	useEffect(() => {
		let cancelled = false;
		async function load() {
			setLoading(true);
			setError("");
			try {
				const [familyInfo, storyList, selectedStory] =
					await Promise.all([
						getFamilyInfo(familyToken),
						getStories(familyToken),
						storyId
							? getStory(familyToken, storyId)
							: Promise.resolve(null),
					]);
				if (!cancelled) {
					setFamily(familyInfo);
					setStories(storyList);
					setStory(selectedStory);
				}
			} catch (err) {
				if (!cancelled) setError(errorMessage(err));
			} finally {
				if (!cancelled) setLoading(false);
			}
		}
		void load();
		return () => {
			cancelled = true;
		};
	}, [familyToken, storyId]);

	useEffect(
		() => () => {
			if (previewUrl) URL.revokeObjectURL(previewUrl);
			questionStream.current
				?.getTracks()
				.forEach((track) => track.stop());
		},
		[previewUrl],
	);

	function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
		const file = event.target.files?.[0];
		if (!file) return;
		if (!file.type.startsWith("image/")) {
			setError("Please choose an image file.");
			return;
		}
		if (previewUrl) URL.revokeObjectURL(previewUrl);
		setPhotoFile(file);
		setPreviewUrl(URL.createObjectURL(file));
		setError("");
	}

	async function handleUpload(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!photoFile) {
			setError("Choose a photo before adding it to the album.");
			return;
		}
		setUploading(true);
		setError("");
		setNotice("");
		try {
			await uploadPhoto(
				familyToken,
				await compressPhoto(photoFile),
				caption.trim(),
				"hi-IN",
			);
			setPhotoFile(null);
			setCaption("");
			setPreviewUrl("");
			setNotice(
				"Photo added. It’s ready for your elder to share its story.",
			);
		} catch (err) {
			setError(errorMessage(err));
		} finally {
			setUploading(false);
		}
	}

	async function copyElderLink() {
		if (!family) return;
		try {
			await navigator.clipboard.writeText(
				`${window.location.origin}/elder/${family.elderToken}`,
			);
			setNotice("Elder link copied.");
			setError("");
		} catch {
			setError(
				"Couldn’t copy the link. Please copy it from the address bar instead.",
			);
		}
	}

	async function startQuestionRecording() {
		setError("");
		setQuestionAudio(null);
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: true,
			});
			questionStream.current = stream;
			questionParts.current = [];
			const mimeType = supportedAudioType();
			const recorder = new MediaRecorder(
				stream,
				mimeType ? { mimeType } : undefined,
			);
			questionRecorder.current = recorder;
			recorder.ondataavailable = (event) => {
				if (event.data.size > 0) questionParts.current.push(event.data);
			};
			recorder.onstop = () => {
				setQuestionAudio(
					new Blob(questionParts.current, {
						type: recorder.mimeType || "audio/webm",
					}),
				);
				stream.getTracks().forEach((track) => track.stop());
				questionStream.current = null;
				setRecordingQuestion(false);
			};
			recorder.start();
			setRecordingQuestion(true);
		} catch (err) {
			setError(`Microphone unavailable: ${errorMessage(err)}`);
		}
	}

	async function handleQuestion(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!story) return;
		if (!questionText.trim() && !questionAudio) {
			setError("Write a question or record one first.");
			return;
		}
		setSendingQuestion(true);
		setError("");
		setNotice("");
		try {
			await createQuestion(
				familyToken,
				story.id,
				questionText.trim(),
				questionAudio ?? undefined,
			);
			setQuestionText("");
			setQuestionAudio(null);
			setNotice("Question sent. Your elder will hear it next time.");
		} catch (err) {
			setError(errorMessage(err));
		} finally {
			setSendingQuestion(false);
		}
	}

	if (loading) return <LoadingPage label="Opening your family album…" />;
	if (!family)
		return (
			<ErrorPage
				message={error || "This family link could not be opened."}
				onRetry={() => window.location.reload()}
			/>
		);

	if (storyId && story) {
		return (
			<main className="family-page">
				<FamilyHeader
					onHome={() => navigate(`/family/${familyToken}`)}
				/>
				<div className="story-page">
					<button
						className="text-link back-link"
						onClick={() => navigate(`/family/${familyToken}`)}
					>
						← Back to album
					</button>
					<header className="story-heading">
						<p className="eyebrow">A family story</p>
						<h1>{story.title}</h1>
						<p className="story-date">
							{formatDate(story.createdAt)}
						</p>
					</header>
					{story.photoUrl && (
						<img
							className="story-photo"
							src={story.photoUrl}
							alt={
								story.caption ||
								"Photo that inspired this story"
							}
						/>
					)}
					<article className="story-article">
						<h2>In their words</h2>
						<p className="story-body" lang="hi">
							{story.story}
						</p>
						<div className="translation">
							<h2>In English</h2>
							<p>{story.translation}</p>
						</div>
						{story.audioUrl && (
							<audio
								className="audio-player"
								controls
								src={story.audioUrl}
							>
								Your browser does not support audio playback.
							</audio>
						)}
					</article>
					<form
						className="question-card"
						onSubmit={(event) => void handleQuestion(event)}
					>
						<p className="eyebrow">Keep the story going</p>
						<h2>Ask a question for next time</h2>
						<label className="sr-only" htmlFor="story-question">
							Your question
						</label>
						<textarea
							id="story-question"
							value={questionText}
							onChange={(event) =>
								setQuestionText(event.target.value)
							}
							placeholder="What would you love to know?"
							rows={3}
						/>
						<div className="question-actions">
							{recordingQuestion ? (
								<button
									className="button button-secondary"
									type="button"
									onClick={() =>
										questionRecorder.current?.stop()
									}
								>
									Stop recording
								</button>
							) : (
								<button
									className="text-link"
									type="button"
									onClick={() =>
										void startQuestionRecording()
									}
								>
									<span aria-hidden="true">◉</span>{" "}
									{questionAudio
										? "Record again"
										: "Ask by voice"}
								</button>
							)}
							{questionAudio && (
								<span className="audio-ready">
									Voice question ready
								</span>
							)}
							<button
								className="button button-primary"
								disabled={sendingQuestion || recordingQuestion}
							>
								{sendingQuestion ? "Sending…" : "Send question"}
							</button>
						</div>
						{error && (
							<p className="inline-error" role="alert">
								{error}
							</p>
						)}
						{notice && (
							<p className="inline-success" role="status">
								{notice}
							</p>
						)}
					</form>
				</div>
			</main>
		);
	}

	return (
		<main className="family-page">
			<FamilyHeader onHome={() => navigate(`/family/${familyToken}`)} />
			<div className="family-content">
				<section className="family-welcome">
					<div>
						<p className="eyebrow">Your family album</p>
						<h1>
							A place for the stories
							<br />
							that matter.
						</h1>
						<p>
							Add a photo to begin. Your elder can open their
							private link to tell the story behind it.
						</p>
					</div>
					<div className="family-actions">
						<button
							className="button button-secondary copy-link"
							onClick={() => void copyElderLink()}
						>
							<span aria-hidden="true">↗</span> Copy elder link
						</button>
						{family.elderToken && (
							<button
								className="text-link preview-link"
								onClick={() =>
									navigate(`/elder/${family.elderToken}`)
								}
							>
								Preview elder view →
							</button>
						)}
					</div>
				</section>
				{error && (
					<p className="inline-error" role="alert">
						{error}
					</p>
				)}
				{notice && (
					<p className="inline-success" role="status">
						{notice}
					</p>
				)}
				<section className="upload-card">
					<div className="section-heading">
						<div>
							<p className="eyebrow">Start with a photograph</p>
							<h2>Add to the album</h2>
						</div>
						<span className="section-index">01</span>
					</div>
					<form
						className="upload-form"
						onSubmit={(event) => void handleUpload(event)}
					>
						<label
							className={`photo-picker ${previewUrl ? "has-photo" : ""}`}
						>
							{previewUrl ? (
								<img
									src={previewUrl}
									alt="Selected photo preview"
								/>
							) : (
								<span className="upload-placeholder">
									<span className="upload-icon">＋</span>
									<strong>Choose a photo</strong>
									<small>JPG, PNG or HEIC</small>
								</span>
							)}
							<input
								type="file"
								accept="image/*"
								onChange={choosePhoto}
							/>
						</label>
						<div className="upload-fields">
							<label htmlFor="photo-caption">
								A little context <span>(optional)</span>
							</label>
							<textarea
								id="photo-caption"
								value={caption}
								onChange={(event) =>
									setCaption(event.target.value)
								}
								placeholder="A summer wedding in Jaipur…"
								rows={3}
							/>
							<div className="language-note">
								<span aria-hidden="true">◉</span>
								<span>
									Conversation language <strong>Hindi</strong>
								</span>
								<span className="language-code">hi-IN</span>
							</div>
							<button
								className="button button-primary"
								disabled={uploading || !photoFile}
							>
								{uploading
									? "Adding photo…"
									: "Add photo to album"}{" "}
								<span aria-hidden="true">↗</span>
							</button>
							<p className="small-note">
								Your elder can start with this photo whenever
								they’re ready.
							</p>
						</div>
					</form>
				</section>
				<section className="stories-section">
					<div className="section-heading">
						<div>
							<p className="eyebrow">Collected with love</p>
							<h2>Stories from your family</h2>
						</div>
						<span className="section-index">
							{String(stories.length).padStart(2, "0")}
						</span>
					</div>
					{stories.length ? (
						<div className="story-grid">
							{stories.map((item) => (
								<button
									className="story-card"
									key={item.id}
									onClick={() =>
										navigate(
											`/family/${familyToken}/stories/${item.id}`,
										)
									}
								>
									{item.photoUrl ? (
										<img src={item.photoUrl} alt="" />
									) : (
										<div className="story-card-placeholder">
											✿
										</div>
									)}
									<div>
										<p className="eyebrow">
											A story to keep
										</p>
										<h3>{item.title}</h3>
										<p className="story-card-date">
											{formatDate(item.createdAt, true)}
										</p>
									</div>
									<span className="card-arrow">↗</span>
								</button>
							))}
						</div>
					) : (
						<div className="empty-stories">
							<span aria-hidden="true">✿</span>
							<p>
								No stories yet. A photograph is a lovely place
								to start.
							</p>
						</div>
					)}
				</section>
			</div>
		</main>
	);
}
