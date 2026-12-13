# NomadX setup and deployment

This replaces the old `QUICK_START.md`, `README_BACKEND_SETUP.md`,
`GEMINI_INTEGRATION.md`, `DEPLOY_GEMINI.md`, `TROUBLESHOOTING_AI.md` and
`check-edge-function.sh`. Those described functions and SQL that no longer
match the code (for example a `create-trip-ai` function that doesn't exist).

## 1. Frontend

```bash
npm install
cp .env.example .env    # then fill in the two Supabase values
npm run dev             # http://localhost:8080
```

Before pushing, run `npm run typecheck` and `npm run build`.

## 2. Database

Apply every file in `supabase/migrations/` **in filename order**, either with
the Supabase CLI or by pasting them into the SQL editor:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

On a **fresh** project, start from `0000_full_schema.sql`. On the **existing
production** project (created by Prisma), skip `0000` and `001`, because they
already exist there. All migrations from `002` onward are safe to re-run.

### Production: applying 011 and 012 (security + invites)

`011_security_rls.sql` turns on Row Level Security for every table. Before it,
anyone with the public anon key (it's in the JS bundle) could read and write
expenses, itineraries, friend lists and notifications for every user.

1. Back up first: Database → Backups, or `supabase db dump > backup.sql`.
2. Apply `011`, then `012`.
3. Deploy the frontend from this commit **at the same time**. 011 hides the
   `User.email` column from clients, and older frontend builds that run
   `select('*')` on `User` will get "permission denied".
4. Smoke test with two accounts: create a trip, copy the invite link from the
   Members tab, open it in a private window, sign up, join, add an expense.

Both migrations were tested on a clean Postgres 16 with all earlier
migrations, including a re-run, plus role-by-role access checks.

## 3. Edge functions

```bash
supabase secrets set GEMINI_API_KEY=<key from aistudio.google.com>
# optional:
supabase secrets set ALLOWED_ORIGINS=https://x-nomade.vercel.app,http://localhost:8080
supabase secrets set AI_FREE_PLANS_PER_MONTH=5

supabase functions deploy generate-trip-plan
supabase functions deploy public-trip --no-verify-jwt   # share links work logged-out
```

`generate-trip-plan` now:
- only lets the trip owner or an EDITOR generate a plan (it used to accept any trip id)
- refuses a second plan on a trip that already has one (HTTP 409)
- enforces the free quota (HTTP 429) and logs every run to `AiGeneration`
- sends the Gemini key in a header instead of the URL

### AI troubleshooting

| Symptom | Fix |
| --- | --- |
| 404 from the function | Deploy `generate-trip-plan` |
| "Origin not allowed" (403) | Add your domain to `ALLOWED_ORIGINS` |
| "Gemini API key not configured" | `supabase secrets set GEMINI_API_KEY=...` |
| 429 | The user hit the monthly free quota (see the `AiGeneration` table) |
| 502 "planner is busy" | Gemini overloaded. Check function logs, then retry |

Logs: Dashboard → Edge Functions → `generate-trip-plan` → Logs.

## 4. Auth settings (Supabase dashboard → Authentication → URL configuration)

- **Site URL:** `https://x-nomade.vercel.app`
- **Redirect URLs:** add `https://x-nomade.vercel.app/**` and
  `http://localhost:8080/**`. Password reset (`/reset-password`), Google login
  and email confirmation now return users to the page they came from
  (e.g. `/join/<code>`), so a wildcard is needed.

## 5. Hosting (Vercel)

`vercel.json` rewrites every path to `index.html`. Set
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Vercel project's
environment variables.
