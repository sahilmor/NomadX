# NomadX

**Live app:** [nomadx.site](https://www.nomadx.site)

AI trip planner for budget group trips in India: get a full plan with realistic prices, see the cost per person, plan live with friends, then split and settle on the trip.

**Stack:** React 18 + TypeScript + Vite · Tailwind + shadcn/ui · TanStack Query · Supabase (Postgres, Auth, Realtime, Edge Functions) · Google Gemini · Leaflet · Vercel

Product direction and roadmap: [AUDIT_AND_MVP.md](AUDIT_AND_MVP.md)

## Run locally

```bash
npm install
cp .env.example .env   # then fill in your Supabase URL + anon key
npm run dev            # http://localhost:8080
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run typecheck` | `tsc` on the app |
| `npm run lint` | ESLint |
| `npm run build` | Production build to `dist/` |

CI (`.github/workflows/ci.yml`) runs typecheck, lint and build on every push and PR.

## Phone app (PWA)

The site installs to the home screen: `public/manifest.webmanifest`, `public/sw.js` and `public/offline.html`. The service worker only runs in production builds, so test it with `npm run build && npm run preview`. Bump `PAGES` in `sw.js` when you change `offline.html`.

## Backend (Supabase)

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push                              # apply supabase/migrations
supabase secrets set GEMINI_API_KEY=<key>     # from Google AI Studio
supabase secrets set AI_DAILY_LIMIT=5         # optional, AI plans per user per day
supabase functions deploy generate-trip-plan
supabase functions deploy public-trip
```

- Never put the service-role key in `.env`. Edge functions get it from Supabase automatically.
- `generate-trip-plan` only lets the trip owner or an editor generate, and caps each user's AI plans per day (`AiGeneration` table).
- Supabase pauses Free projects after a quiet week. `api/keep-alive.js` queries the database four times a day (Vercel cron, set in `vercel.json`) to prevent that.
- Clients can't read other users' emails. User search goes through the `search_users` RPC (exact match on email).

### Edge functions

| Function | Purpose |
|---|---|
| `generate-trip-plan` | Calls Gemini, writes city stops, POIs, itinerary, stays and transport for a trip |
| `public-trip` | Read-only data for `/t/:publicId` share links (trips with LINK/PUBLIC visibility) |

**AI errors:**
- 404: function not deployed.
- 401: session expired; sign in again.
- 403: you aren't the trip's owner or an editor.
- 429: daily limit reached.
- Anything else: check *Supabase → Edge Functions → generate-trip-plan → Logs*.

## Deploy

Vercel. `vercel.json` rewrites all paths to `index.html`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Vercel project. Add your domain to `ALLOWED_ORIGINS` in `supabase/functions/generate-trip-plan/index.ts`.
