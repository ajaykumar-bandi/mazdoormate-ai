# MazdoorMate AI

**Your Work. Your Wages. Your Voice.** A mobile-first wage companion for India's daily-wage workers, built for the Scaler × Wispr Flow hackathon's Livelihoods and Small Business theme.

MazdoorMate helps workers keep self-reported work, wage, payment and advance records in one place. New profiles start empty. All balances are calculated from saved ledger data, and no financial write is made until the worker reviews and confirms it.

## Run locally

Requirements: Node.js 22.12+ and npm.

```bash
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Vite serves the frontend and proxies `/api` requests to the Express server on port 3001. A local `.env` is optional; copy `.env.example` only when configuring optional services. Keep real credentials out of tracked files.

## Run with Docker

Requirements: Docker with Compose.

```bash
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). The app and `/api/health` work without an `.env` file, Gemini key or Supabase project. Stop with `Ctrl+C`; add `-d` to run in the background.
On the Welcome screen, choose **Continue without account** to open the full local workspace. Work records use this browser's IndexedDB and remain separate from any signed-in account. Supported work statements can use the on-device rule-based voice fallback; other AI requests explain that no provider key is configured. Gemini audio transcription and generated speech require a Gemini key.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

Docker builds also run the test suite and production build. See [the three-minute demo](docs/demo-script.md) and [pitch-deck outline](docs/pitch-deck.md).

## Project map

- `src/components`, `src/layouts`, `src/pages`: shared UI, responsive app shell and routed screens.
- `src/hooks`, `src/voice`: browser speech recognition, speech synthesis, audio capture and React hooks.
- `src/services`, `src/database`: workspace-scoped wage ledger, profile preferences, exports and Dexie/IndexedDB persistence.
- `src/financial`, `src/translations`, `src/types`: integer-paise calculations, English/Hindi/Telugu copy and shared models.
- `src/ai`, `src/tests`, `server/ai`: validated frontend API client, local work-record fallback, voice workflow and AI provider integration/tests.
- `server`: Express API, request validation, rate limiting and server-side Gemini/Groq/OpenRouter integration.
- `api/[...path].ts`, `vercel.json`: Vercel Express function adapter and Vite SPA routing.
- `supabase/migrations`: optional RLS-protected user ledger snapshot table.

## Features

- **Local and account workspaces:** Without Supabase configuration, choose **Continue without account** to use work entry, wage calculations, history, Wage Guardian and Work Passport on this device. These IndexedDB records use a separate local worker scope. When Supabase is configured, email/password and Google sign-in remain required for account workspaces.
- **Work History:** Add, edit, delete, search and filter records by day, week or month. Payments can be allocated to the selected outstanding work record.
- **Deterministic wage ledger:** Store money as integer paise. Show total earnings, received payments, pending wages, working days and contractor balances from actual records. Partial payments and advances are not double-counted. Unallocated advances remain separate until explicitly applied.
- **Voice-to-ledger:** Speak naturally in English, Hindi, Telugu or mixed language. Final browser-recognized text is interpreted automatically; Gemini, Groq and OpenRouter use the same validated structured response, with configured providers tried in order. A work request opens the existing work form with recognized details filled in; the Zod-backed slot manager marks each field complete, missing, invalid or skipped, updates the form as answers arrive, and asks one localized question at a time while preserving structured facts across turns. A work record requires the contractor, date, work type and description, site, hours per day, days worked, daily wage or total earnings, payment and advance amounts (say ₹0 if none), and payment due date. Payment/advance dates are required only when those amounts are above ₹0; contractor phone, skills and voice notes remain optional. Speech responses use browser speech synthesis. Saving still requires explicit confirmation. Payments remain distinct from earnings; local ledger logic calculates pending wages. Manual entry remains available.
- **AI provider behavior:** Text interpretation uses configured providers only (Gemini, then Groq, then OpenRouter). Supported work statements can use the existing on-device rule-based fallback to prepare an unsaved draft. Unsupported requests with no configured provider show a clear, localized configuration message; manual forms remain available.
- **Multilingual speech output:** Browser speech remains preferred when a matching voice is installed. If not, the server can generate English, Hindi, or Telugu audio with Gemini TTS when `GEMINI_API_KEY` is configured.
- **Wage Guardian:** Contractor balances, payment and advance history, upcoming due dates and overdue records. A record is overdue only when it has an agreed due date that has passed. Reminder drafts use saved amounts and dates, are editable, and can be copied or opened as a WhatsApp draft only after the user approves; no message is sent automatically.
- **Digital Work Passport:** A self-reported work timeline with recorded days, categories, contractor history and earnings. Filter by date range and export the selected work records as CSV or JSON. It is not a verified employment certificate.
- **Profile and privacy:** Set a name and language, disable microphone input, export local account data, or confirm deletion. Account users can manually back up/restore their ledger to Supabase.
- **Responsive interface:** Desktop sidebar and mobile navigation, accessible labels and empty states, with reduced-motion support.

## Configuration

`.env.example` contains placeholders only. Copy it to an ignored `.env`; configure one or more AI providers:

```dotenv
GEMINI_API_KEY=your-server-side-key
GEMINI_MODEL=gemini-3.5-flash-lite
GROQ_API_KEY=your-server-side-key
GROQ_MODEL=llama-3.3-70b-versatile
OPENROUTER_API_KEY=your-server-side-key
OPENROUTER_MODEL=openai/gpt-4o-mini
GEMINI_TTS_MODEL=gemini-2.5-flash-preview-tts
PORT=3001
```

Configured providers are tried in order: Gemini, Groq, then OpenRouter. Groq uses JSON mode and the same server-side Zod validation; OpenRouter uses structured JSON output. Direct uploaded-audio transcription remains a Gemini feature, while browser speech recognition submits text to any configured provider. Model availability, quotas and pricing can change; choose models enabled for your accounts. Keys are server-only: never use `VITE_*` variables, add credentials to source control, or expose them in the browser. If no provider key is configured, supported work statements may use the on-device rule-based fallback; other AI requests clearly report that AI is not configured. Manual work entry and the local ledger remain available.

When the browser has no voice matching the selected language (or no speech-synthesis support), the app can use `/api/ai/tts` with `GEMINI_API_KEY`; `GEMINI_TTS_MODEL` is optional and defaults to `gemini-2.5-flash-preview-tts`. The endpoint is rate-limited and sends only the assistant's response text to Gemini for speech generation. Generated audio is not stored. TTS quota and pricing may differ from text interpretation; check current terms and enable it only if appropriate.

Optional Supabase account support requires these frontend build variables:

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

Enable email/password authentication and apply `supabase/migrations/20261127_user_ledgers.sql` using the Supabase SQL editor or CLI. The migration enables Row Level Security and restricts ledger snapshots to `auth.uid() = user_id`. The anon key is a public client key; **never use a service-role key in the browser or a `VITE_*` variable**. Docker bakes `VITE_SUPABASE_*` values into the frontend at image build time, so rebuild after changing them.

For Google sign-in, enable the Google provider in Supabase Auth and add your Google OAuth client ID and secret there. In Google Cloud Console, allow the Supabase callback URL shown by the provider setup (usually `https://<project-ref>.supabase.co/auth/v1/callback`). In Supabase Auth URL Configuration, allow `http://localhost:5173/welcome`, `http://localhost:8080/welcome`, and your deployed app's `/welcome` URL.

## API

- `GET /api/health` returns the API health status.
- `POST /api/ai/interpret` accepts `{ "text": "...", "conversationId": "...", "language": "en|hi|te" }`. Gemini, Groq or OpenRouter returns a structured intent and entities validated with Zod. Supported intents cover work, payment, advance, wage/history/balance queries, reminders, corrections, confirmation, cancellation and unknown requests.
- `POST /api/ai/interpret-audio` accepts a base64 audio note (up to 3 MiB raw audio; 30-second capture cap) in a supported browser format. The app asks before uploading it to Gemini and does not retain the recording.
- `POST /api/ai/tts` accepts assistant response text and a supported language, and returns generated WAV audio. It requires the server-side `GEMINI_API_KEY`.

AI providers only interpret language; the application calculates every balance locally. Browser speech-recognition availability, regional voices and accent accuracy vary by browser/device, and recognition is not guaranteed offline. The browser's speech provider may process microphone audio under its own privacy policy. Recognized text is sent to the configured AI provider after a worker starts voice input and finishes speaking; captured audio is sent only after the worker chooses transcription. Temporary server conversation context stores structured facts for up to 10 minutes (up to six turns), not raw audio or full transcripts. AI requests are limited to 20 per minute per client IP.

## Storage, synchronization and privacy

If cloud TTS is used, only the assistant's response text is sent to Gemini for speech generation; the generated audio is not stored.

Signed-in accounts use worker-scoped IndexedDB ledgers. Records persist in that browser; they are not automatically uploaded. Account backup is a **manual JSON snapshot**, not continuous or multi-device synchronization. Each upload replaces the user's prior snapshot; restore is allowed only into an empty local account. Account deletion removes the local workspace and its cloud backup, but does not delete the user's Supabase Auth identity. Legacy local guest records are not deleted, but account-only access no longer exposes them in the application.

The application sends only the text/audio the user chooses to submit for AI interpretation. Avoid including unnecessary sensitive information in a note. Work/passport data is self-reported and not independently verified; MazdoorMate is not a bank, wage adjudicator, legal service or proof of employment.

## Deployment

### Docker

```bash
docker compose up --build
```

This is the supported zero-credential deployment path and serves the production frontend plus API on port 8080.

### Vercel (optional)

The repository includes a Vite SPA rewrite and an Express catch-all function. Set one or more of `GEMINI_API_KEY`, `GROQ_API_KEY`, and `OPENROUTER_API_KEY`, plus optional model variables, as server environment variables in the Vercel project. If enabling Supabase, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build environment variables. Deployments were not verified against a live Vercel account. Vercel's request-size and function-duration limits apply; the audio recorder is capped at 3 MiB raw to leave room for base64/JSON overhead under the standard request-body limit. Serverless instances can be ephemeral, so the in-memory AI follow-up context may be lost between requests; the user must repeat missing details if that happens. Do not treat an untested deployment as production-ready.

## Third-party services and cost risks

The core local ledger uses open-source dependencies and needs no paid account. Optional services include Google's Gemini API, Supabase Auth/Postgres, Vercel hosting, and browser-vendor speech services. Free tiers and pricing/quotas can change; AI/audio calls, bandwidth, function invocations and storage can incur charges depending on provider settings. Check the current official terms and pricing before enabling a public deployment:

- [Google AI Studio / Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Supabase pricing](https://supabase.com/pricing)
- [Vercel pricing and limits](https://vercel.com/pricing)
- [Vercel Express functions](https://vercel.com/docs/frameworks/backend/express)
- [Vercel Vite deployments](https://vercel.com/docs/frameworks/frontend/vite)

## Known limitations

- Supabase Auth/RLS and cloud backup were not live-tested without project credentials.
- Browser speech recognition and speech output need manual verification on target devices; Telugu/Hindi accent accuracy is provider-dependent.
- Supabase synchronization is manual snapshot upload/restore, not continuous sync.
- Vercel configuration is provided but not deployment-tested; serverless in-memory conversation context is best-effort.
- Audio is capped and sent as a single request; long recordings or providers/models that reject the chosen audio format are unsupported.
