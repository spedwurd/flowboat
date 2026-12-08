# CLAUDE.md — Familiar

Context for future Claude Code sessions. Read this before changing anything.

## What this is

**Familiar** (working name) is a word-finding practice app for stroke survivors with **aphasia**, built from
their own life: family photos, family names and family voices. It's a high school entry for the **Diamond
Challenge** entrepreneurship competition. **Submission due: Jan 14, 2027.** The owner is a student who must be
able to explain every part of the code to judges.

### The problem
People with aphasia struggle to name things and people they know. Speech therapy sessions are short and
expensive, so home practice matters. Existing apps (e.g. Tactus Naming Therapy) use stock photos, make families
add custom photos by hand, rely on self-scoring, and only drill single words.

### Differentiators (keep these front and centre in every phase)
1. **Zero-setup personalization.** Family uploads photos. AI suggests labels for objects, and the family confirms
   or edits them. The family types people's names once per photo. **No face recognition, ever.**
2. **Family voice cues.** A family member records the word (e.g. "It's me, Ethan!") and that recording is used as a hint.
3. **The app listens.** Speech recognition checks the attempt, and "close" attempts count as progress.
4. **Conversation mode.** After naming practice, an AI partner asks simple, warm questions about the photo.
5. **Therapist dashboard.** The therapist sees practice history and which cues helped.

## How to work in this repo

- **Work in phases. Stop after each phase**, show the user how to run it, and wait for their OK before starting
  the next phase.
- **Keep code simple and well-commented.** Prefer plain, readable code over clever abstractions. Put a short
  comment at the top of each file explaining what it does and why. Comment the logic a judge might ask about
  (the cue hierarchy, matching, scheduling, RLS).
- Small, focused files. No unnecessary libraries.
- Pure logic (cues, matching, scheduling) lives in `src/lib/` as plain functions, with Vitest tests.
- Update the **Status** section at the bottom of this file when a phase is finished.

## Decisions made (Dec 8, 2026)

| Topic | Decision |
|---|---|
| Database | **Hosted Supabase free project**, not local Docker. SQL migrations live in `supabase/migrations/` so the setup is reproducible. |
| Patient access | **Patient mode on the family account.** The family signs in once on the patient's tablet and turns on Patient mode, a locked, simplified UI. Leaving it takes a 3-second long-press on a small "Family" button, plus an optional 4-digit PIN. The patient never types a password. |
| Demo | **Seeded demo account.** A "Try the demo" button on the landing page signs into a demo family (server-side, using credentials from env vars). `npm run demo:reset` restores the demo data. AI features have **canned fallbacks** so a slow network can't break a live demo. |
| Hosting | **Vercel free tier**, set up at the end of Phase 1. HTTPS is required for iPad microphone access and PWA install. |
| Auth method | Email + password through Supabase Auth. Magic links depend on email delivery, which is rate-limited on the free tier. |
| Package manager | npm (Node 22). |

## Tech stack

- **Next.js (App Router) + TypeScript + Tailwind CSS.** Installable PWA via `app/manifest.ts` plus Apple meta tags
  (many users are on iPads).
  - No offline service worker caching of patient data, because caching health data on the device is a privacy risk.
- **Supabase:** Auth, Postgres with **row-level security on every table**, and **private** storage buckets
  (`photos`, `voice-cues`) served only via short-lived signed URLs.
- **Anthropic API** via the official SDK `@anthropic-ai/sdk`, **server-side only** (route handlers / server actions).
  - Model ID comes from the env var `ANTHROPIC_MODEL` (default `claude-opus-5-5`). Never hard-code it.
  - Photo labeling: vision input + structured JSON output (`output_config.format`), with `effort: "low"`.
  - Conversation mode (Phase 3): streaming responses.
  - Enable server-side refusal fallbacks (`betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`)
    and always check `stop_reason` before reading content.
  - Opus 5.5 does not accept assistant prefill, `budget_tokens`, or forced `tool_choice`. Use structured outputs instead.
- **Speech-to-text behind a provider interface** (`src/lib/speech/`). Start with the browser Web Speech API.
  Safari support is flaky, so the design must let a hosted STT API be swapped in later without touching UI code.
- **Text-to-speech:** browser `speechSynthesis`. **Family recordings:** `MediaRecorder`. iOS Safari records
  `audio/mp4`, so store the MIME type alongside each recording.
- **Secrets:** all keys in `.env.local` (git-ignored). `.env.example` lists every variable with no values.
  `SUPABASE_SERVICE_ROLE_KEY` and `ANTHROPIC_API_KEY` must never be imported into client components. Use
  `import "server-only"` in files that touch them.

## Users and roles

- **Patient:** practices on a tablet or phone in Patient mode. This screen must be *extremely* simple.
- **Family member:** owns the account. Uploads photos, confirms labels, records voice cues. **One family account
  manages exactly one patient.**
- **Therapist (Phase 4):** read-only progress view for linked patients, linked via an invite code from the family.

## Naming practice logic

### Cueing hierarchy (least help to most)
| Level | Cue | Example |
|---|---|---|
| 1 | No cue: just the photo | (photo) |
| 2 | Meaning cue: category or description | "This is something you drink from." |
| 3 | First-sound cue | "It starts with 'mm'…" |
| 4 | Written cue: first letters shown | **MU_** |
| 5 | Model: family voice cue if recorded, else TTS says the whole word. The user then repeats it. | "It's me, Ethan!" |

- Record **which cue level led to success** for every item, on every attempt.
- The meaning cue is suggested by AI for objects and written by the family for people (e.g. "your grandson").
- The first sound is derived from spelling, handling common digraphs (sh, ch, th, ph, wh, ck) and spoken with TTS.

### Answer matching (Phase 2)
- Normalize: lowercase, strip punctuation and filler words ("um", "it's", "that's a").
- Fuzzy match with **Levenshtein similarity + Double Metaphone** (phonetic), checking every word and word pair in
  the transcript and every STT alternative.
- Classify each attempt as **correct / close / not yet**. "Close" counts as progress.
- Always offer a manual **"I got it"** button, because STT struggles with aphasic speech.

### Spaced repetition (Phase 2)
Simple Leitner boxes. Success with little help moves an item up a box (seen less often). Struggling sends it back
to box 1 (seen sooner, and again later in the same session). Keep the rules in one small, tested function.

## Accessibility rules for the patient UI (non-negotiable)
- One task per screen. **Huge tap targets** (min ~72px, mostly full-width). High contrast. Large text (base ≥ 24px).
  Icons always paired with words.
- **No timers, no fail sounds, no red X's, no red at all.** Calm, encouraging feedback only ("Good try! Let's hear it together.").
- Minimal reading. **Every instruction has a speaker button** that reads it aloud.
- **No dead ends.** Every screen has an obvious **Next** and **Help** button.

## Conversation mode rules (Phase 3: the AI partner's system prompt)
- Short sentences. One question at a time. Patient and warm.
- Ask about the photo's people and context, using the family's labels and the optional short note the family adds to each photo.
- Never correct grammar harshly. Gently reflect back what the user said.
- No medical advice. If the user seems distressed, respond kindly and suggest taking a break.

## Privacy
Sensitive health data plus family photos.
- Private buckets + signed URLs (short expiry). RLS so a user only ever sees their own patient's data.
- Strip EXIF metadata (including GPS) and resize photos in the browser before upload.
- **No third-party analytics** (no Vercel Analytics, no GA).
- A clear **"Delete all my data"** option in family settings that removes rows, storage files and the auth user.
- Photos are sent to the Anthropic API only for labeling, and the UI says so.
- This is a competition prototype, **not HIPAA-compliant**. Say that honestly if asked.

## Data model (Postgres)

All tables have RLS. Access rule: the row's `patient_id` belongs to a patient whose `family_user_id = auth.uid()`
(helper function `is_my_patient(patient_id)`). Storage object paths start with `{patient_id}/`, and storage
policies check that first folder.

- `patients`: id, family_user_id (unique: one patient per family), display_name, patient_mode_pin_hash, created_at
- `photos`: id, patient_id, storage_path, note (optional context for conversation mode), created_at
- `items`: one thing to name in a photo. id, photo_id, patient_id, kind (`object` | `person`), word, meaning_cue,
  source (`ai` | `family`), confirmed, voice_cue_path, voice_cue_mime, created_at
- `attempts`: id, item_id, patient_id, session_id, cue_level (1–5), result (`correct` | `close` | `not_yet`),
  method (`manual` | `speech`), heard_text, created_at
- Phase 2: Leitner `box` and `due_at` on `items`
- Phase 4: `therapist_links` (therapist_user_id, patient_id), `invite_codes`

## File structure (target)

```
├─ CLAUDE.md, README.md, .env.example, .gitignore
├─ supabase/migrations/         SQL: tables, RLS policies, storage buckets/policies
├─ scripts/seed-demo.ts         creates/resets the demo family (uses service role key)
├─ demo-assets/                 placeholder/generated images for the demo (no real people)
├─ public/icons/                PWA icons
└─ src/
   ├─ proxy.ts (or middleware.ts, depending on Next version) — refreshes the Supabase session, guards routes
   ├─ app/
   │  ├─ page.tsx               landing: "Sign in" / "Try the demo"
   │  ├─ manifest.ts            PWA manifest
   │  ├─ login/                 email + password auth
   │  ├─ family/                family area: setup, photos, photo detail (labels + voice cues), settings
   │  ├─ practice/              Patient mode: naming drill (Phase 3 adds talk/)
   │  ├─ therapist/             Phase 4
   │  └─ api/                   label/ (Claude vision), demo/, delete-account/, chat/ (Phase 3)
   ├─ components/
   │  ├─ patient/               BigButton, SpeakButton, CueCard, PatientShell (Next/Help always visible)
   │  └─ family/                PhotoUploader, LabelEditor, VoiceRecorder
   └─ lib/
      ├─ supabase/              browser client, server client
      ├─ anthropic.ts           server-only Claude client + labeling call
      ├─ cues.ts                builds the 5 cue levels for an item  (tested)
      ├─ tts.ts                 speechSynthesis wrapper
      ├─ speech/                STT provider interface + Web Speech implementation (Phase 2)
      ├─ matching.ts            normalize + Levenshtein + Double Metaphone (Phase 2, tested)
      └─ scheduler.ts           Leitner spaced repetition (Phase 2, tested)
```

## Build phases
- **Phase 1:** Project setup, auth, family photo upload, AI label suggestions with confirm/edit, naming drill with
  the cueing hierarchy (manual "I got it" / "More help"), family voice cue recording, Patient mode, demo mode
  seeded, README, Vercel deploy.
- **Phase 2:** Speech recognition attempts, fuzzy matching (correct / close / not yet), practice history, spaced repetition.
- **Phase 3:** Conversation mode.
- **Phase 4:** Therapist dashboard (invite-code linking, progress charts, cue-level breakdown).

## Demo data
A fake family. Patient "Robert", with photos of grandson Ethan at hockey, daughter Maya, the dog Biscuit, a coffee
mug, a guitar and a garden. **Use placeholder illustrations or AI-generated images only, never real people's
photos.** Demo labels are pre-seeded so the demo works without calling the API. The goal is a smooth 60-second
pitch video and a live demo for judges without a real account.

## Implementation notes (learned while building — read before editing)
- **Next.js 16.5**: APIs differ from older training data. Docs ship in `node_modules/next/dist/docs/` (see
  AGENTS.md). Middleware is now `src/proxy.ts`. `cacheComponents` is deliberately OFF (all pages are per-user).
  Page/layout props use the generated global types `PageProps<"/route">` / `LayoutProps<"/route">`; run
  `npx next typegen` if `tsc` can't find them, and `rm -rf .next` if it complains about deleted routes.
- **Env var names**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
  `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `DEMO_EMAIL`, `DEMO_PASSWORD`.
- **Writes**: files (photos, audio) upload browser → Supabase Storage directly (avoids server body limits);
  database writes go through server actions (`src/app/**/actions.ts`), which run as the user (RLS applies).
  The service-role admin client is used only in `deleteAllData` and `scripts/seed-demo.ts`.
- **Anthropic SDK v1.x**: labeling uses `client.beta.messages.parse` + `betaZodOutputFormat` (zod v4) with
  `betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`, `output_config.effort: "low"`.
- **Demo**: `npm run demo:reset` (scripts/seed-demo.ts) recreates the demo user. Demo illustrations are SVGs in
  `demo-assets/source/`, rendered to PNG by `scripts/render-assets.sh` (headless Chrome). Canned label fallback for
  `demo-assets/upload-samples/kitchen-table.png` lives in `src/lib/demo-labels.ts`.
- **Patient mode** = httpOnly cookie `familiar_patient_mode=on`, enforced in `src/proxy.ts`; exit via
  `exitPatientMode` server action (PIN = scrypt "salt:hash" in `src/lib/pin.ts`).
- Plain `<img>` (not next/image) is intentional for private signed URLs (eslint rule disabled with a comment).
- Phase 1 practice order = never-practiced first, then least recently practiced (in `src/app/practice/page.tsx`).
  Attempts record `method: "manual"`; Phase 2 adds `"speech"` and the Leitner scheduler.

## Status
- [x] Phase 1 — built Dec 8, 2026. Build, lint, typecheck and 16 tests pass. Needs the user's Supabase project
      and API key for end-to-end testing; Vercel deploy is done by the user following README.
- [ ] Phase 2
- [ ] Phase 3
- [ ] Phase 4
