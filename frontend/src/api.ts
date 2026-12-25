export type FamilySpace = {
  familyToken: string;
  elderToken: string;
};

export type Story = {
  id: string;
  title: string;
  story: string;
  translation: string;
  photoUrl: string | null;
  caption: string;
  audioUrl: string | null;
  createdAt: string;
};

export type StorySession = {
  sessionId: string;
  photoUrl: string;
  caption: string;
  questionText: string;
  questionAudioUrl: string | null;
};

export type FinishedStory = {
  title: string;
  story: string;
  audioUrl: string | null;
};

type MockPhoto = {
  id: string;
  url: string;
  caption: string;
  used: boolean;
};

type MockSession = {
  id: string;
  photo: MockPhoto;
  storyId: string | null;
  questionText: string;
  answerCount: number;
  audioUrl: string | null;
  finished: FinishedStory | null;
};

type MockFamily = FamilySpace & {
  photos: MockPhoto[];
  stories: Story[];
  sessions: Map<string, MockSession>;
  questions: { storyId: string; text: string; audioUrl: string | null }[];
};

const mockEnabled = import.meta.env.VITE_USE_MOCK_API !== "false";
const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");
const families = new Map<string, MockFamily>();
const followUps = [
  "उस दिन के बारे में थोड़ा और बताएँ?",
  "आपको उस समय कैसा महसूस हुआ था?",
  "इस याद में आपको सबसे ज़्यादा क्या याद आता है?",
];

function makeToken(): string {
  return crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
}

function getMockFamily(familyToken: string): MockFamily {
  const family = families.get(familyToken);
  if (!family) throw new Error("This family link is not available in this tab. Create a new family space.");
  return family;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, init);
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function createFamily(): Promise<FamilySpace> {
  if (!mockEnabled) return request<FamilySpace>("/api/families", { method: "POST" });
  const family: MockFamily = {
    familyToken: makeToken(),
    elderToken: makeToken(),
    photos: [],
    stories: [],
    sessions: new Map(),
    questions: [],
  };
  families.set(family.familyToken, family);
  return { familyToken: family.familyToken, elderToken: family.elderToken };
}

export async function getFamilyInfo(familyToken: string): Promise<FamilySpace> {
  if (mockEnabled) {
    const { familyToken: token, elderToken } = getMockFamily(familyToken);
    return { familyToken: token, elderToken };
  }
  return request<FamilySpace>(`/api/families/${encodeURIComponent(familyToken)}`);
}

export async function uploadPhoto(
  familyToken: string,
  photo: Blob,
  caption: string,
  language: string,
): Promise<void> {
  if (mockEnabled) {
    const family = getMockFamily(familyToken);
    family.photos.push({ id: crypto.randomUUID(), url: URL.createObjectURL(photo), caption, used: false });
    return;
  }
  const body = new FormData();
  body.append("photo", photo, "photo.jpg");
  body.append("caption", caption);
  body.append("language", language);
  await request(`/api/families/${encodeURIComponent(familyToken)}/photos`, { method: "POST", body });
}

export async function getStories(familyToken: string): Promise<Story[]> {
  if (mockEnabled) return getMockFamily(familyToken).stories;
  return request<Story[]>(`/api/families/${encodeURIComponent(familyToken)}/stories`);
}

export async function getStory(familyToken: string, storyId: string): Promise<Story> {
  if (mockEnabled) {
    const story = getMockFamily(familyToken).stories.find((item) => item.id === storyId);
    if (!story) throw new Error("This story could not be found.");
    return story;
  }
  return request<Story>(`/api/families/${encodeURIComponent(familyToken)}/stories/${encodeURIComponent(storyId)}`);
}

export async function createQuestion(
  familyToken: string,
  storyId: string,
  text: string,
  audio?: Blob,
): Promise<void> {
  if (mockEnabled) {
    const family = getMockFamily(familyToken);
    if (!family.stories.some((story) => story.id === storyId)) throw new Error("This story could not be found.");
    family.questions.push({ storyId, text, audioUrl: audio ? URL.createObjectURL(audio) : null });
    return;
  }
  const body = new FormData();
  if (text) body.append("text", text);
  if (audio) body.append("audio", audio, "question.webm");
  await request(`/api/families/${encodeURIComponent(familyToken)}/stories/${encodeURIComponent(storyId)}/questions`, { method: "POST", body });
}

export async function getNextSession(elderToken: string): Promise<StorySession | null> {
  if (mockEnabled) {
    const family = [...families.values()].find((item) => item.elderToken === elderToken);
    if (!family) throw new Error("This elder link is not available in this tab. Create a family space first.");
    const pendingQuestion = family.questions.shift();
    let photo: MockPhoto | undefined;
    let storyId: string | null = null;
    let questionText = "इस तस्वीर को देखकर आपको कौन-सी याद आती है?";
    let questionAudioUrl: string | null = null;
    if (pendingQuestion) {
      const story = family.stories.find((item) => item.id === pendingQuestion.storyId);
      if (story) {
        photo = family.photos.find((item) => item.url === story.photoUrl);
        storyId = story.id;
        questionText = pendingQuestion.text || "आपके परिवार ने इस कहानी के बारे में एक सवाल पूछा है।";
        questionAudioUrl = pendingQuestion.audioUrl;
      }
    }
    if (!photo) photo = family.photos.find((item) => !item.used);
    if (!photo) return null;
    if (!storyId) {
      photo.used = true;
      if (photo.caption) questionText = `आपके परिवार ने इस तस्वीर के बारे में एक बात लिखी है। इसे देखकर आपको क्या याद आता है?`;
    }
    const session: MockSession = {
      id: crypto.randomUUID(),
      photo,
      storyId,
      questionText,
      answerCount: 0,
      audioUrl: null,
      finished: null,
    };
    family.sessions.set(session.id, session);
    return {
      sessionId: session.id,
      photoUrl: photo.url,
      caption: photo.caption,
      questionText,
      questionAudioUrl,
    };
  }
  return request<StorySession | null>(`/api/elder/${encodeURIComponent(elderToken)}/next`);
}

export async function submitAnswer(
  elderToken: string,
  sessionId: string,
  fullAudio: Blob,
  chunks: Blob[],
): Promise<{ followUp: { text: string; audioUrl: string | null } | null }> {
  if (mockEnabled) {
    const { session } = getMockSession(elderToken, sessionId);
    session.answerCount += 1;
    session.audioUrl ??= URL.createObjectURL(fullAudio);
    const nextQuestion = followUps[session.answerCount - 1];
    if (nextQuestion) return { followUp: { text: nextQuestion, audioUrl: null } };
    return { followUp: null };
  }
  const body = new FormData();
  body.append("fullAudio", fullAudio, `answer.${audioExtension(fullAudio)}`);
  chunks.forEach((chunk, index) => body.append("chunks", chunk, `chunk-${index}.${audioExtension(chunk)}`));
  return request(`/api/elder/${encodeURIComponent(elderToken)}/sessions/${encodeURIComponent(sessionId)}/answers`, { method: "POST", body });
}

export async function finishSession(elderToken: string, sessionId: string): Promise<FinishedStory> {
  if (mockEnabled) {
    const { session } = getMockSession(elderToken, sessionId);
    const story: FinishedStory = {
      title: "A memory, in your own words",
      story: "यह डेमो कहानी है। असली कहानी आपकी बात सुनकर यहाँ लिखी जाएगी।",
      audioUrl: null,
    };
    session.finished = story;
    return story;
  }
  return request<FinishedStory>(`/api/elder/${encodeURIComponent(elderToken)}/sessions/${encodeURIComponent(sessionId)}/finish`, { method: "POST" });
}

export async function sendSession(elderToken: string, sessionId: string): Promise<void> {
  if (mockEnabled) {
    const { family, session } = getMockSession(elderToken, sessionId);
    if (!session.finished) throw new Error("The story is not ready to send yet.");
    if (session.storyId) {
      const story = family.stories.find((item) => item.id === session.storyId);
      if (story) {
        story.story += `\n\n${session.finished.story}`;
        story.title = session.finished.title;
        story.audioUrl = session.audioUrl;
      }
    } else {
      family.stories.unshift({
        id: crypto.randomUUID(),
        title: session.finished.title,
        story: session.finished.story,
        translation: "An English translation will be available when the backend is connected.",
        photoUrl: session.photo.url,
        caption: session.photo.caption,
        audioUrl: session.audioUrl,
        createdAt: new Date().toISOString(),
      });
    }
    return;
  }
  await request(`/api/elder/${encodeURIComponent(elderToken)}/sessions/${encodeURIComponent(sessionId)}/send`, { method: "POST" });
}

export async function redoSession(elderToken: string, sessionId: string): Promise<void> {
  if (mockEnabled) {
    const { session } = getMockSession(elderToken, sessionId);
    session.answerCount = 0;
    session.audioUrl = null;
    session.finished = null;
    return;
  }
  await request(`/api/elder/${encodeURIComponent(elderToken)}/sessions/${encodeURIComponent(sessionId)}/redo`, { method: "POST" });
}

function getMockSession(elderToken: string, sessionId: string): { family: MockFamily; session: MockSession } {
  const family = [...families.values()].find((item) => item.elderToken === elderToken);
  const session = family?.sessions.get(sessionId);
  if (!family || !session) throw new Error("This conversation is no longer available.");
  return { family, session };
}

function audioExtension(blob: Blob): string {
  return blob.type.includes("mp4") ? "mp4" : "webm";
}
