# Familiar

**Word-finding practice for stroke survivors with aphasia, built from their own life.**

Families upload photos. AI suggests words, the family confirms them and types people's names, and family
members record voice hints ("It's me, Ethan!"). The person practicing then names the people and things
they love, getting just enough help, step by step.

> Student prototype for the Diamond Challenge (2027). Familiar supports, but doesn't replace, speech therapy.
> It is not a medical device and is not HIPAA-certified.

---

## Setup on macOS (about 20 minutes)

### 1. Install the tools
You need **Node.js 22 or newer**. Check with `node -v`. If it's missing, install it from <https://nodejs.org>
(or `brew install node` if you use Homebrew).

```bash
cd path/to/this/folder
npm install
cp .env.example .env.local
```

You'll fill in `.env.local` in the next steps. **Never commit `.env.local` or share its contents.**
(`.gitignore` already keeps it out of git.)

### 2. Create the Supabase project (database, login and file storage)
1. Sign up at <https://supabase.com>, then click **New project** (the free tier is fine). Pick a region near you
   and save the database password somewhere safe.
2. Open **SQL Editor** → **New query**, paste the whole of `supabase/migrations/20261208000000_init.sql`
   and click **Run**. This creates the tables, the privacy rules (row-level security) and the two private
   storage buckets.
3. Copy your keys into `.env.local`:
   - **Project Settings → Data API** (or the **Connect** button): *Project URL* → `NEXT_PUBLIC_SUPABASE_URL`
   - **Project Settings → API Keys**: the *publishable* key → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - Same page: the *secret* key → `SUPABASE_SERVICE_ROLE_KEY` (keep this one extra private: it bypasses
     all privacy rules, so it's only used by the demo script and "Delete all my data")
   - If your project only shows "legacy" keys, use **anon** and **service_role** instead.
4. For the prototype, turn off email confirmation: **Authentication → Sign In / Providers → Email**, then
   switch off **Confirm email**. (If you leave it on, new families must click a link in their email before
   signing in.)

### 3. Get an Anthropic API key (AI word suggestions)
1. Sign in at <https://console.anthropic.com>, add a little credit under **Billing**, and create a key under
   **API Keys**.
2. Put it in `.env.local` as `ANTHROPIC_API_KEY`. Leave `ANTHROPIC_MODEL=claude-opus-5-5`.

Each photo suggestion costs roughly a cent or two. *If you're under 18, check Anthropic's (and Supabase's
and Vercel's) terms. A parent or teacher may need to own the account.*

Without a key the app still works: families just type words themselves, and the sample photo in
`demo-assets/upload-samples/` gets pre-written suggestions.

### 4. Create the demo family
In `.env.local`, set `DEMO_PASSWORD` to any password of 8+ characters (keep `DEMO_EMAIL=demo@example.com`), then:

```bash
npm run demo:reset
```

This creates **Robert** with 6 illustrated photos (grandson Ethan at hockey, daughter Maya, dog Biscuit, mug,
guitar, garden) and 12 words. Run it again any time to reset the demo to a clean state, for example right
before judging.

### 5. Run it

```bash
npm run dev
```

Open <http://localhost:3000> and click **Try the demo**.

| Command | What it does |
|---|---|
| `npm run dev` | Start the app at http://localhost:3000 |
| `npm test` | Run the unit tests (cue hierarchy logic) |
| `npm run demo:reset` | Create or reset the demo family |
| `npm run build` | Production build (what Vercel runs) |
| `zsh scripts/render-assets.sh` | Re-render demo illustrations and icons from their SVG sources (needs Google Chrome) |

---

## Try it: a 60-second demo path

1. **Landing page → Try the demo.** You're in Robert's family area.
2. **Add photos →** choose `demo-assets/upload-samples/kitchen-table.png`. The AI suggests *teapot, apple,
   glasses, book* with hints. Click **Yes, this is right** on each, or edit them.
3. On any word, click **Record** and say the word ("It's me, Ethan!" for a person) → **Use this**.
4. Back on **Photos**, click **Start Patient mode**. This is the patient's screen.
5. Look at Ethan's photo and tap **Help me** a few times to show the hints: meaning → first sound → first
   letters → the family's voice. Tap **I said it!** and the success screen appears.
6. To leave Patient mode, press and **hold** the small **Family** button for 3 seconds.

**Tips for recording the pitch video:** use Safari or Chrome, set the browser to full screen, and turn the
volume up so the spoken hints are recorded. To give the demo real family voices, put recordings in
`demo-assets/voice/` named after the word (`ethan.m4a`, `maya.m4a`, …) and run `npm run demo:reset`.
Only use voices of people who agreed to it.

---

## Put it online with Vercel (needed for iPads)
iPads only allow microphone recording and "Add to Home Screen" on a secure **https://** site.

1. Put the code on GitHub. A **private** repository is recommended:
   ```bash
   git add -A && git commit -m "Familiar Phase 1"
   # create an empty private repo on github.com, then:
   git remote add origin https://github.com/<you>/familiar.git
   git push -u origin main
   ```
2. At <https://vercel.com/new>, import the repository. Before you click **Deploy**, open **Environment
   Variables** and add every variable from your `.env.local`.
3. After it deploys, copy your `https://….vercel.app` address. In Supabase, go to **Authentication → URL
   Configuration** and set **Site URL** to that address.
4. **On the iPad:** open the address in Safari, then tap **Share → Add to Home Screen**. Familiar now opens
   full-screen like an app.

---

## How it works (for judges)

```
 Family's browser ──(photo, shrunk & GPS removed)──▶ Supabase Storage (private bucket)
        │                                                     │
        ├── server action ──▶ Next.js server ──▶ Claude (Anthropic) suggests words
        │                          │
        │                          └──▶ Supabase Postgres (row-level security on every table)
        │
 Patient's tablet ◀── short-lived signed URLs for photos & voice hints
```

- **Next.js (App Router) + TypeScript + Tailwind**, installable as a PWA.
- **Supabase** handles login, the Postgres database and private file storage. **Row-level security** means
  the database itself refuses to show one family's data to another family (`supabase/migrations/`).
- **Claude** (via Anthropic's official SDK, server-side only) looks at a photo and returns object words plus a
  meaning hint, in an exact JSON format (`src/lib/anthropic.ts`). It is told to skip people: families type
  names themselves, and there is **no face recognition**.
- **The cueing hierarchy** (`src/lib/cues.ts`, with tests) goes from least to most help:
  1. the photo alone, 2. a meaning hint, 3. the first sound, 4. the first letters, 5. the family's voice (or
  the computer voice) saying the word. Every attempt records which level helped.
- **Patient mode** is a locked, extra-simple screen. Leaving it takes a 3-second press, plus an optional PIN.
- **Accessibility:** huge buttons, icons always paired with words, a "Hear it" button on every instruction,
  the Atkinson Hyperlegible font (designed for low vision), no timers, and no red or "wrong" sounds.
- **Privacy:** private storage with 1-hour signed links, photo location data stripped in the browser, no
  analytics or trackers, and "Delete all my data" in Settings.

### Project layout
```
supabase/migrations/   database tables, privacy rules, storage buckets (SQL)
scripts/               demo seed/reset script, asset renderer
demo-assets/           illustrated demo photos (no real people) + SVG sources
src/proxy.ts           keeps users signed in; locks Patient mode
src/app/               pages: landing, login, family/, practice/
src/components/        family/ (uploader, word cards, voice recorder) and patient/ (drill, big buttons)
src/lib/               cues (tested), Claude labeling, Supabase clients, text-to-speech, PIN hashing
```

## Roadmap
- **Phase 2:** speech recognition checks each attempt (correct / close / not yet), practice history, spaced repetition
- **Phase 3:** conversation mode, a warm AI partner that asks simple questions about the photo
- **Phase 4:** therapist dashboard with invite codes, progress charts and which cues helped
