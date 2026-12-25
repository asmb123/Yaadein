# Yaadein frontend

The frontend uses React, TypeScript, and Vite. From this directory:

```sh
npm install
npm run dev
```

Vite serves the app at the local URL it prints (usually `http://localhost:5173`).
The default mock API keeps family spaces, photos, and stories in memory for
the current browser tab. Refreshing or closing the tab clears demo data.

To configure the mock API explicitly, copy `.env.example` to `.env.local`:

```dotenv
VITE_USE_MOCK_API=true
VITE_API_BASE_URL=http://localhost:8000
```

Set `VITE_USE_MOCK_API=false` to send requests to the backend. A family link
uses `GET /api/families/{familyToken}` to reload its elder link, in addition to
the endpoints listed in the project API contract. `VITE_API_BASE_URL` may be
left empty when the frontend and backend share an origin.

## Try the mock flow

1. On `/`, create a family space.
2. Add a photo and optional caption from the family album.
3. Use **Preview elder view** to keep the in-memory demo in the same tab.
4. Start the conversation, allow microphone access, and record a response.
5. Complete the follow-up questions, review the demo story, then send it.
6. Return to the family link to open the story and send a text or voice question.

The mock does not transcribe or synthesize audio, or produce a real story or
translation. It uses browser speech playback when available and clearly marked
demo story text. As mock data exists only in page memory, a copied elder link
opened in another tab or after a page reload cannot access that demo family.
With the backend connected, copied links work independently. The elder
recording uses one full recording plus standalone chunks rotated every 25
seconds.

Run the frontend checks:

```sh
npm run build
npm run lint
```
