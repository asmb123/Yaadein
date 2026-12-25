export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}

export function supportedAudioType(): string {
  if (typeof MediaRecorder === "undefined") throw new Error("This browser does not support audio recording.");
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

export function waitForRecorderStop(recorder: MediaRecorder): Promise<void> {
  if (recorder.state === "inactive") return Promise.resolve();
  return new Promise((resolve) => recorder.addEventListener("stop", () => resolve(), { once: true }));
}

export function formatTime(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function formatDate(value: string, monthOnly = false): string {
  return new Date(value).toLocaleDateString(undefined, monthOnly ? { month: "long", year: "numeric" } : { month: "long", day: "numeric", year: "numeric" });
}

export async function speak(text: string): Promise<void> {
  if (!("speechSynthesis" in window)) return;
  await new Promise<void>((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "hi-IN";
    utterance.onend = () => resolve();
    utterance.onerror = () => reject(new Error("इस ब्राउज़र में आवाज़ उपलब्ध नहीं है।"));
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  });
}

export async function playAudio(url: string, fallbackText: string): Promise<void> {
  const audio = new Audio(url);
  const finished = new Promise<void>((resolve, reject) => {
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error("Audio playback failed."));
  });
  try {
    await audio.play();
    await finished;
  } catch {
    await speak(fallbackText);
  }
}

export async function compressPhoto(file: File): Promise<Blob> {
  const image = await loadImage(file);
  const ratio = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * ratio);
  canvas.height = Math.round(image.height * ratio);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Couldn’t prepare this photo. Please try another image.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Couldn’t compress this photo.")), "image/jpeg", 0.84);
  });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Couldn’t read this photo. Please choose another one.")); };
    image.src = url;
  });
}
