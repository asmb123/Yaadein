import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import {
	finishSession,
	getNextSession,
	redoSession,
	sendSession,
	submitAnswer,
	type StorySession,
} from "../api";
import { ElderMessage } from "../components/Shared";
import {
	errorMessage,
	formatTime,
	playAudio,
	speak,
	supportedAudioType,
	waitForRecorderStop,
} from "../components/browser";

type ElderStage =
	| "start"
	| "playing"
	| "ready"
	| "recording"
	| "thinking"
	| "read-back"
	| "sent"
	| "nothing"
	| "error";

export function ElderRoute() {
	const { elderToken = "" } = useParams();
	const [stage, setStage] = useState<ElderStage>("start");
	const [session, setSession] = useState<StorySession | null>(null);
	const [followUp, setFollowUp] = useState<{
		text: string;
		audioUrl: string | null;
	} | null>(null);
	const [finished, setFinished] = useState<{
		title: string;
		story: string;
		audioUrl: string | null;
	} | null>(null);
	const [error, setError] = useState("");
	const [seconds, setSeconds] = useState(0);
	const [busy, setBusy] = useState(false);
	const fullRecorder = useRef<MediaRecorder | null>(null);
	const chunkRecorder = useRef<MediaRecorder | null>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const fullParts = useRef<Blob[]>([]);
	const chunkParts = useRef<Blob[]>([]);
	const chunks = useRef<Blob[]>([]);
	const recordingActive = useRef(false);
	const rotationTimer = useRef<number | null>(null);
	const secondsTimer = useRef<number | null>(null);
	const stopWaiters = useRef(new WeakMap<MediaRecorder, Promise<void>>());
	const pendingAnswer = useRef<{ audio: Blob; chunks: Blob[] } | null>(null);
	const needsFinish = useRef(false);
	const retryAction = useRef<() => void>(() => undefined);

	useEffect(
		() => () => {
			recordingActive.current = false;
			if (rotationTimer.current !== null)
				window.clearInterval(rotationTimer.current);
			if (secondsTimer.current !== null)
				window.clearInterval(secondsTimer.current);
			streamRef.current?.getTracks().forEach((track) => track.stop());
			window.speechSynthesis?.cancel();
		},
		[],
	);

	async function begin() {
		setError("");
		setStage("thinking");
		retryAction.current = () => void begin();
		try {
			const next = await getNextSession(elderToken);
			if (!next) {
				setStage("nothing");
				return;
			}
			setSession(next);
			setFollowUp(null);
			setFinished(null);
			await playPrompt(next.questionText, next.questionAudioUrl);
		} catch (err) {
			setError(errorMessage(err));
			setStage("error");
		}
	}

	async function playPrompt(text: string, audioUrl: string | null) {
		setError("");
		setStage("playing");
		try {
			if (audioUrl) await playAudio(audioUrl, text);
			else await speak(text);
			setStage("ready");
		} catch (err) {
			setError(errorMessage(err));
			retryAction.current = () => void playPrompt(text, audioUrl);
			setStage("error");
		}
	}

	async function startRecording() {
		setError("");
		retryAction.current = () => void startRecording();
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: true,
			});
			streamRef.current = stream;
			fullParts.current = [];
			chunkParts.current = [];
			chunks.current = [];
			const type = supportedAudioType();
			const options = type ? { mimeType: type } : undefined;
			const full = new MediaRecorder(stream, options);
			const chunk = new MediaRecorder(stream, options);
			fullRecorder.current = full;
			chunkRecorder.current = chunk;
			full.ondataavailable = (event) => {
				if (event.data.size) fullParts.current.push(event.data);
			};

			const startChunk = () => {
				chunkParts.current = [];
				const recorder = new MediaRecorder(stream, options);
				chunkRecorder.current = recorder;
				recorder.ondataavailable = (event) => {
					if (event.data.size) chunkParts.current.push(event.data);
				};
				recorder.onstop = () => {
					const blob = new Blob(chunkParts.current, {
						type: recorder.mimeType || type || "audio/webm",
					});
					if (blob.size) chunks.current.push(blob);
					if (recordingActive.current) startChunk();
				};
				recorder.start();
			};
			full.start();
			chunkRecorder.current = chunk;
			chunk.ondataavailable = (event) => {
				if (event.data.size) chunkParts.current.push(event.data);
			};
			chunk.onstop = () => {
				const blob = new Blob(chunkParts.current, {
					type: chunk.mimeType || type || "audio/webm",
				});
				if (blob.size) chunks.current.push(blob);
				if (recordingActive.current) startChunk();
			};
			chunk.start();
			recordingActive.current = true;
			setSeconds(0);
			setStage("recording");
			secondsTimer.current = window.setInterval(
				() => setSeconds((value) => value + 1),
				1000,
			);
			rotationTimer.current = window.setInterval(() => {
				const activeChunk = chunkRecorder.current;
				if (
					recordingActive.current &&
					activeChunk?.state === "recording"
				) {
					stopWaiters.current.set(
						activeChunk,
						waitForRecorderStop(activeChunk),
					);
					activeChunk.stop();
				}
			}, 25_000);
		} catch (err) {
			setError(`माइक शुरू नहीं हो पाया। ${errorMessage(err)}`);
			setStage("error");
		}
	}

	async function stopRecording() {
		if (!session || !recordingActive.current) return;
		recordingActive.current = false;
		if (rotationTimer.current !== null)
			window.clearInterval(rotationTimer.current);
		if (secondsTimer.current !== null)
			window.clearInterval(secondsTimer.current);
		setStage("thinking");
		setBusy(true);
		const full = fullRecorder.current;
		const chunk = chunkRecorder.current;
		const waitFull = full ? waitForRecorderStop(full) : Promise.resolve();
		const waitChunk = chunk
			? (stopWaiters.current.get(chunk) ?? waitForRecorderStop(chunk))
			: Promise.resolve();
		if (full?.state === "recording") full.stop();
		if (chunk?.state === "recording") {
			stopWaiters.current.set(chunk, waitChunk);
			chunk.stop();
		}
		await Promise.all([waitFull, waitChunk]);
		const audio = new Blob(fullParts.current, {
			type: full?.mimeType || "audio/webm",
		});
		pendingAnswer.current = { audio, chunks: [...chunks.current] };
		await processCapturedAnswer();
	}

	async function processCapturedAnswer() {
		if (!session) return;
		setStage("thinking");
		setBusy(true);
		try {
			if (pendingAnswer.current) {
				const answer = pendingAnswer.current;
				const result = await submitAnswer(
					elderToken,
					session.sessionId,
					answer.audio,
					answer.chunks,
				);
				pendingAnswer.current = null;
				if (result.followUp) {
					needsFinish.current = false;
					setFollowUp(result.followUp);
					await playPrompt(
						result.followUp.text,
						result.followUp.audioUrl,
					);
					return;
				}
				needsFinish.current = true;
			}
			if (needsFinish.current) {
				const newStory = await finishSession(
					elderToken,
					session.sessionId,
				);
				needsFinish.current = false;
				setFinished(newStory);
				setStage("read-back");
				void readBackStory(newStory);
			}
		} catch (err) {
			setError(`जवाब भेजा नहीं जा सका। ${errorMessage(err)}`);
			retryAction.current = () => void processCapturedAnswer();
			setStage("error");
		} finally {
			setBusy(false);
			streamRef.current?.getTracks().forEach((track) => track.stop());
			streamRef.current = null;
		}
	}

	async function readBackStory(story: {
		title: string;
		story: string;
		audioUrl: string | null;
	}) {
		setStage("read-back");
		try {
			if (story.audioUrl) await playAudio(story.audioUrl, story.story);
			else await speak(story.story);
		} catch (err) {
			setError(`कहानी की आवाज़ नहीं चल पाई। ${errorMessage(err)}`);
			retryAction.current = () => void readBackStory(story);
			setStage("error");
		}
	}

	async function sendStory() {
		if (!session) return;
		setBusy(true);
		try {
			await sendSession(elderToken, session.sessionId);
			setStage("sent");
		} catch (err) {
			setError(errorMessage(err));
			retryAction.current = () => void sendStory();
			setStage("error");
		} finally {
			setBusy(false);
		}
	}

	async function redoStory() {
		if (!session) return;
		setBusy(true);
		setError("");
		try {
			await redoSession(elderToken, session.sessionId);
			pendingAnswer.current = null;
			needsFinish.current = false;
			setFollowUp(null);
			setFinished(null);
			setStage("ready");
		} catch (err) {
			setError(errorMessage(err));
			retryAction.current = () => void redoStory();
			setStage("error");
		} finally {
			setBusy(false);
		}
	}

	return (
		<main className="elder-page">
			<header className="elder-header">
				<span className="brand-mark" aria-hidden="true">
					य
				</span>
				<span>Yaadein</span>
			</header>
			{stage === "start" && (
				<section className="elder-panel elder-start">
					<span className="elder-flower" aria-hidden="true">
						✿
					</span>
					<p className="eyebrow">आपकी यादें, आपकी आवाज़</p>
					<h1>
						नमस्ते।
						<br />
						एक कहानी सुनें?
					</h1>
					<p>
						तैयार हों तो शुरू करें। हम एक पुरानी तस्वीर के बारे में
						आपसे पूछेंगे।
					</p>
					<button
						className="elder-button"
						onClick={() => void begin()}
					>
						शुरू करें <span aria-hidden="true">→</span>
					</button>
				</section>
			)}
			{stage === "thinking" && !busy && (
				<ElderMessage
					icon="…"
					title="एक पल"
					body="आपकी तस्वीर तैयार हो रही है।"
					action="फिर से कोशिश करें"
					onAction={() => void begin()}
				/>
			)}
			{stage === "nothing" && (
				<ElderMessage
					icon="✿"
					title="अभी कोई नई तस्वीर नहीं है"
					body="जब आपका परिवार कोई तस्वीर भेजेगा, वह यहाँ दिखाई देगी।"
					action="फिर से देखें"
					onAction={() => void begin()}
				/>
			)}
			{stage === "error" && (
				<ElderMessage
					icon="!"
					title="कोई परेशानी हुई"
					body={error || "कृपया फिर से कोशिश करें।"}
					action="फिर से कोशिश करें"
					onAction={() => retryAction.current()}
				/>
			)}
			{[
				"playing",
				"ready",
				"recording",
				"thinking",
				"read-back",
				"sent",
			].includes(stage) && (
				<section className="elder-panel elder-session">
					{session?.photoUrl && (
						<img
							className="elder-photo"
							src={session.photoUrl}
							alt={session.caption || "आपके परिवार की तस्वीर"}
						/>
					)}
					<p className="eyebrow">
						{stage === "read-back" || stage === "sent"
							? "आपकी कहानी"
							: "एक तस्वीर, एक याद"}
					</p>
					{stage === "read-back" && finished ? (
						<>
							<h1 className="readback-title">{finished.title}</h1>
							<p
								className="elder-prompt story-readback"
								lang="hi"
							>
								{finished.story}
							</p>
						</>
					) : (
						<p className="elder-prompt" lang="hi">
							{followUp?.text ?? session?.questionText}
						</p>
					)}
					{stage === "playing" && (
						<div className="elder-status">सुनिए…</div>
					)}
					{stage === "thinking" && (
						<div className="elder-status">
							<span className="loading-dot" /> सुन रहे हैं…
						</div>
					)}
					{stage === "recording" && (
						<div className="elder-status recording-status">
							<span className="recording-dot" /> रिकॉर्ड हो रहा है
							· {formatTime(seconds)}
						</div>
					)}
					{stage === "ready" && (
						<div className="elder-actions">
							<button
								className="elder-button"
								onClick={() => void startRecording()}
							>
								<span aria-hidden="true">●</span> बोलने के लिए
								दबाएँ
							</button>
						</div>
					)}
					{stage === "recording" && (
						<button
							className="elder-button elder-stop"
							onClick={() => void stopRecording()}
						>
							■ रोकें
						</button>
					)}
					{stage === "read-back" && (
						<div className="elder-actions">
							<button
								className="elder-button"
								disabled={busy}
								onClick={() => void sendStory()}
							>
								भेजें <span aria-hidden="true">✓</span>
							</button>
							<button
								className="elder-secondary-button"
								disabled={busy}
								onClick={() => void redoStory()}
							>
								फिर से
							</button>
						</div>
					)}
					{stage === "sent" && (
						<div className="elder-done">
							<span aria-hidden="true">✓</span>
							<h2>धन्यवाद।</h2>
							<p>आपकी कहानी परिवार के साथ साझा हो गई है।</p>
							<button
								className="elder-secondary-button"
								onClick={() => {
									setStage("start");
									setSession(null);
								}}
							>
								वापस जाएँ
							</button>
						</div>
					)}
				</section>
			)}
		</main>
	);
}
