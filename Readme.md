# Yaadein

## To run

1. Used react in the frontend so run the following in `/frontend`:

- `npm install`
- `npm run dev`

2. Used fastapi in the backend so run the following in `/backend`:

- make a .env following the .env.example
- `uv sync`
- `uv run uvicorn app.main:app --reload`

**Every story starts the next conversation.**

A voice-first web app that helps families collect and keep their elders' stories. A family member shares an old photo, the app looks at it and asks the elder about it, and the conversation becomes a story page the whole family can read and hear.

> **Status:** in development

## The problem

Our grandparents carry stories that are rarely written down or recorded. Many find typing hard, and "tell me about your life" is a difficult question to answer. A photo and a spoken question make it easier to begin.

## How it works

1. A family member uploads a photo, with an optional caption.
2. A vision model notes what is visible, and the app prepares a question about it.
3. The elder opens a link, sees the photo and hears the question in their native language.
4. The elder taps the mic and tells the story.
5. The AI asks two or three follow-up questions.
6. The app creates a story page.
7. The elder listens to it, then sends it or records again.
8. The family reads or listens, and asks new questions by voice or text.
9. The elder hears those questions on the next visit, and the story grows.

No live calls are needed. Everyone replies when they are free.

## From photo to question

| Step                          | Model       | Output                                    |
| ----------------------------- | ----------- | ----------------------------------------- |
| Look at the photo and caption | Gemma 4 31B | Short notes in English on what is visible |
| Write the question            | Sarvam 105B | A warm question in the elder's language   |
| Ask it aloud                  | Bulbul      | Spoken question                           |

For example, a photo of a man with a bicycle might lead to "Ye cycle kiski thi?"

## Roles

| Role   | What they do                                            |
| ------ | ------------------------------------------------------- |
| Elder  | Sees photos, hears questions, answers by voice          |
| Family | Uploads photos, reads and hears stories, asks questions |

## Story page

- Title and short story in the elder's language
- English translation
- The family photo
- The elder's original voice recording

## Sarvam services

| Service                                | Used for                          |
| -------------------------------------- | --------------------------------- |
| Gemma 4 31B (via Sarvam Token Factory) | Understanding what is in a photo  |
| Saaras (speech to text)                | Transcribing the elder's voice    |
| Sarvam 105B                            | Questions and story writing       |
| Bulbul (text to speech)                | Speaking questions and read-backs |
| Sarvam Translate                       | English version of each story     |

## Architecture notes

- The conversation is turn by turn: record, transcribe, reply.
- The speech-to-text REST API accepts up to 30 seconds per request. The app splits longer recordings into chunks of about 25 seconds, transcribes each and joins the text.
- The full recording is kept for playback.
- Photos are compressed before being sent to the vision model.
- If the photo cannot be processed, the app asks a question based on the caption, or a general one.
- Spoken questions are limited to the languages Bulbul supports. Hindi comes first.
- API calls go through the backend, so the API key never reaches the browser.

## Principles

- **No invented memories.** The story only tidies up what the elder said. The original audio stays beside the text.
- **Ask, don't guess.** The app never guesses names, relationships, places or years from a photo.
- **Elder-friendly.** One large mic button, no typing, no password.
- **Consent first.** The elder chooses whether each story is shared. Families are told that photos are processed by an AI model.
- **Private by default.** Family links are long and hard to guess. Real photos, recordings and API keys are never committed to this repository.

## Roadmap

- [ ] Record, transcribe and reply loop
- [ ] Photo upload and photo-based questions
- [ ] Follow-up questions with spoken replies
- [ ] Story page with text and audio
- [ ] Family view with English translation and questions
- [ ] Testing with real families
