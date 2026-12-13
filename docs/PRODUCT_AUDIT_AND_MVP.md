# NomadX: product audit and MVP plan

_December 2026. Covers the whole repo: frontend, Supabase schema and
migrations, edge functions, docs and config._

Legend: ✅ fixed on branch `claude/youthful-wozniak-yz0uhm` · 🔜 still to do

---

## 1. Verdict

NomadX already has more real product than most "AI travel planner" projects.
AI generation writes structured data (cities, POIs, itinerary, stay tiers,
transport options) into a real schema. The cost model is thoughtful: per-person
vs per-group costs, night allocation, round-trip legs and Indian fare anchors.
Split & settle, realtime collaboration, share links and PDF export all work.

It looked like a "basic project" for four reasons:

1. **It wasn't safe to launch.** 12 of 16 tables had no Row Level Security, so
   anyone with the public anon key could read and edit every user's data.
2. **It claimed things it didn't do**: "Trusted by 50k+", "$2M saved",
   "Offline Ready", "built-in chat", "drag & drop route planning", plus demo
   trips in EUR/JPY for an INR-only, India-tuned AI.
3. **It had no growth loop.** A group-trip app spreads through the group, but
   friends could only be added by searching for people who already had accounts.
4. **It had no business layer**: no usage limits on a paid API, no analytics,
   no error tracking, no legal pages, no password reset.

This branch fixes 1, 2 and 3, and starts 4 (quota, legal, password reset).
Sections 6 to 8 set out the MVP and what comes next.

---

## 2. Critical issues (security and data)

| # | Issue | Where | Status |
|---|---|---|---|
| S1 | **No RLS on 12 tables** (Expense, SplitShare, ItineraryItem, Poi, CityStop, TripMember, friends, notifications, Subscription, Account, Session, VerificationToken). The anon key ships in the JS bundle, so anyone could read and write every user's data. | migrations | ✅ `011_security_rls.sql`: owner / editor / viewer / member model on every table |
| S2 | **AI function accepted any `tripId`.** It used the service role (bypasses RLS), so any logged-in user could write AI rows into someone else's trip. | `generate-trip-plan` | ✅ checks owner/EDITOR before doing anything |
| S3 | **Every user's email was readable** by any logged-in user (`select email from "User"`), and search did `email ILIKE '%x%'`. | 005 policy, `user.service.ts` | ✅ email column revoked; `search_users()` RPC matches email exactly and never returns it |
| S4 | **Access token printed to the console** (`console.log("TOKEN:", ...)`) and the email logged on every auth event. | `trip.service.ts`, `AuthContext.tsx` | ✅ removed |
| S5 | **Unlimited AI calls**: Gemini costs money, and one user could loop it. | edge fn | ✅ free quota (5 per 30 days, configurable), `AiGeneration` usage log, Premium bypass via `Subscription` |
| S6 | **Members couldn't read the trip itself** (Trip SELECT was owner-only), and EDITORs couldn't pick stays or transport (owner-only policies). Either prod was patched by hand, or shared trips were broken for members. Either way the repo didn't match prod. | 001/002 | ✅ |
| S7 | **Fresh database setup was broken**: `0000_full_schema.sql` left camelCase columns unquoted, so Postgres created `budgetcap`/`startdate` and signup failed. | 0000 | ✅ quoted |
| S8 | Gemini key sent as `?key=` in the URL (ends up in logs). | edge fn | ✅ moved to a header |
| S9 | CORS allow-list was `x-nomad.vercel.app`, but the live site is `x-nomade.vercel.app`. | edge fn | ✅ both, plus `ALLOWED_ORIGINS` secret |
| S10 | Editors could change `Trip.ownerId`. | — | ✅ trigger blocks it |
| S11 | Anyone could fake an "accepted" friendship row. | friends | ✅ policy requires the other side's request |
| S12 | Signup trigger ignored the chosen username, so `username` stayed NULL for email signups and those users were hard to find. | `handle_new_user` | ✅ uses metadata; backfills NULLs |
| S13 | 🔜 Legacy NextAuth tables (`Account`, `Session`, `VerificationToken`) and `_prisma_migrations` are unused. | schema | locked by RLS; **drop them** once confirmed empty |
| S14 | 🔜 No account deletion (needed under India's DPDP Act). | — | Privacy page offers deletion by email for now; build a self-serve flow |

**Before deploying:** apply 011 and 012 together with this frontend build
(see `docs/SETUP.md`). The migrations were tested on clean Postgres 16:
all 13 files apply in order and re-run cleanly, and access was checked
role-by-role (stranger, viewer, editor, owner, anon).

---

## 3. Bugs found

| Bug | Where | Status |
|---|---|---|
| Shared links never showed places: `public-trip` selected `city, style, category`, which aren't Poi columns, so the query failed silently. | `public-trip/index.ts` | ✅ |
| Dashboard "Total Spent" actually showed *budget minus spend*, with a `$` sign on an INR app. | `Dashboard.tsx` | ✅ now "You've Paid", ₹ |
| "Forgot password?" link went to `#`. | `Login.tsx` | ✅ `/forgot-password` + `/reset-password` |
| Hooks called after an early return (React rules-of-hooks; the git log shows two "blank screen" fixes already). | `TripDetail.tsx` | ✅ |
| 12 TypeScript errors, incl. a duplicate `isPerPerson` key in the generated types. | `types.ts` etc. | ✅ `npm run typecheck` is clean |
| No error boundary: any render crash blanked the whole app. | `App.tsx` | ✅ `ErrorBoundary`, with stale-deploy detection |
| Login always went to /dashboard, so deep links (a trip URL, an invite) were lost. | auth pages | ✅ safe `?next=` redirect (open-redirect-proof), kept through Google OAuth and email confirm |
| Friends added in the trip creator became VIEWERs and couldn't edit the plan they were invited to build. | `trip.service.ts` | ✅ EDITOR |
| Return date could be before departure. | `TripCreator.tsx` | ✅ validation + `min` dates |
| AI model fallback skipped to the next model on 4xx and stopped on 5xx (backwards). | edge fn | ✅ |
| Social preview image pointed at a `/logo.png` that doesn't exist. | `index.html` | ✅ |
| Footer: 7 dead `#` links (socials, blog, forum, help, privacy, terms). | `Footer.tsx` | ✅ removed / real pages |
| Notification text duplicated in two places. | Header / Notifications | ✅ `describeNotification()` |

---

## 4. Needs improvement (not done yet)

Ordered by impact.

### Data model
- 🔜 **Picks are linked to expenses by string matching.** A stay pick is found
  with `notes ILIKE 'Stay pick <id>%'` (`stays-transport.service.ts`) and splits
  with `'Split anchor <id>'` (`BudgetTab.tsx`). Editing a note breaks the link.
  Add nullable FK columns `Expense.stayId / transportOptionId / itineraryItemId`.
- 🔜 **Money is `double precision`.** Use `numeric(12,2)` (or integer paise) to avoid rounding drift in settlements.
- 🔜 **Writes aren't atomic.** `replaceSplits` deletes and then inserts. Trip
  creation, member adds and AI generation are 3 separate calls, so a failure
  leaves half-done state. Move these to Postgres RPCs (one transaction each).
- 🔜 `friends` has no unique `(user_id, friend_id)` constraint and mixes
  `'pending'` / `'PENDING'` casing.

### AI quality and UX
- 🔜 **Generation blocks the UI for 10-60 s** on the create screen. Run it in
  the background, show a "building your plan" state on the trip page, and send
  the existing `PLAN_READY` notification.
- 🔜 **No validation of Gemini's JSON.** Missing coordinates fall back to
  `0,0` (a pin in the Atlantic). Validate with a schema and geocode places
  (OpenStreetMap Nominatim is free).
- 🔜 **The AI ignores the user profile.** `interests` and `homeCity` are
  collected in Settings but never sent to the prompt. Easy win.
- 🔜 The function trusts client-sent dates and budget. Read them from the `Trip` row.
- 🔜 No "regenerate this day" or "swap this place". This is the key retention feature (see roadmap).

### Code health
- 🔜 `BudgetTab.tsx` is 1,532 lines. Pull the budget and settle-up maths into
  pure functions with unit tests; that's where money bugs will come from.
- 🔜 **Zero tests, no CI.** Add Vitest (split/settle maths) and one Playwright
  test (create, invite, join, add expense), and a GitHub Action running
  `typecheck`, `lint` and `build` on every PR.
- 🔜 98 `any` types (lint); `getUserTrips` makes one count query per trip (N+1);
  Dashboard fetches by hand in `useEffect` instead of with React Query.
- 🔜 `ensureUserExists` creates profiles client-side, duplicating the
  (now-fixed) signup trigger. Remove it after one release.

### Product polish
- 🔜 Header shows Dashboard / My Trips / Friends to logged-out visitors.
- 🔜 No onboarding or empty states that push toward the first trip; the `WELCOME` notification type is never sent.
- 🔜 Profile and Settings pages overlap. Merge them.
- 🔜 Not installable: add a PWA manifest. Templates and public trips aren't pre-rendered for SEO.

---

## 5. Missing for a startup product

| Area | What's missing | Priority |
|---|---|---|
| **Growth loop** | Invite link that works for people without accounts | ✅ built (`/join/:code`) |
| **Analytics** | No product analytics, so activation and retention can't be measured. Add PostHog (free tier) with ~8 events (§7). | P0 |
| **Error tracking** | Errors only go to `console.error`. Add Sentry; the `ErrorBoundary` has the hook point. | P0 |
| **Cost control** | AI quota | ✅ built |
| **Legal** | Privacy and Terms pages | ✅ drafts (need legal review for DPDP before charging) |
| **Account basics** | Password reset ✅. Account deletion 🔜, email change 🔜 | P1 |
| **Monetization** | `Subscription` table and quota hook exist. Payments (Razorpay) 🔜 | P2, after retention is proven |
| **Feedback channel** | No in-app feedback or WhatsApp community link | P1 |
| **Transactional email** | No "X joined your trip" or "plan ready" emails; in-app notifications only | P2 |
| **Booking / affiliate** | `bookingUrl()` exists. Add affiliate IDs (Booking.com, RedBus, IRCTC partners) for first revenue | P2 |
| **Admin view** | No way to see users, trips or AI usage except raw SQL | P2 |

---

## 6. The MVP

### Positioning
**"Plan a group trip in India in one evening, without the 200-message WhatsApp thread."**

The code already points here: INR only, Indian fare anchors, RedBus-style
departure times, hostels per bed vs hotels per room, scooty rentals, and split
& settle. Competing with global AI planners on "plan anything anywhere" is a
losing fight. Winning one painful, frequent, social use case is not.

**Target user:** 19-28 year olds in Indian metros planning 3-7 day trips with
4-8 friends (Manali, Goa, Rishikesh, Rajasthan, Gokarna) on ₹5k-20k per person.
One person (the "planner friend") does all the work today in Google Sheets and
WhatsApp, and gets no help splitting money afterwards.

### Core loop (the MVP is this and nothing else)
1. **Planner** describes the trip and gets an AI plan with stays, fares and a budget (~60 s).
2. **Planner** drops the invite link in the group chat.
3. **Friends** join in one tap, see the plan, and pick or adjust stays and transport together.
4. **During and after the trip**, everyone logs expenses and sees who owes whom.
5. The settled trip becomes a share link or PDF, and the next trip starts from it.

Each trip brings in 4-8 users, and each of them is a potential planner for the next trip.

### In the MVP
| Feature | State |
|---|---|
| Email + Google auth, password reset | ✅ |
| AI trip plan (cities, places, timed itinerary, stays, transport) | ✅ |
| Stay and transport picking with live budget | ✅ |
| Invite link + join page | ✅ new |
| Realtime collaboration, roles | ✅ (now secured) |
| Expenses, splits, settle-up | ✅ |
| Day map, share link, PDF | ✅ |
| India trip templates that pre-fill the planner | ✅ new |
| Free AI quota | ✅ new |
| Analytics + error tracking | 🔜 P0 |

### Cut or de-emphasise
| Item | Why | Action |
|---|---|---|
| Global destinations / multi-currency | The prompt and fares are India-specific; foreign plans would be wrong | Removed from templates and UI. Revisit after India works |
| Friends system as a social network | Invite links do the job of "add friend"; friend requests rarely get used in trip apps | Keep as-is, move out of the main nav, don't build further |
| Separate Profile page | Overlaps Settings | Merge 🔜 |
| Vanity landing stats, "Join Community" button | Unverifiable; the button did nothing | ✅ replaced |
| Legacy NextAuth + Prisma tables | Unused since moving to Supabase Auth | Locked ✅, drop 🔜 |
| 5 overlapping setup docs + script | Out of date (referenced a function that doesn't exist) | ✅ replaced by `docs/SETUP.md` |
| 28 unused shadcn components, 30 unused packages (Recoil, Gemini SDK in the browser, carousel, charts, OTP, ...) | Dead weight; the main bundle was one 1 MB file | ✅ removed, routes code-split |
| Empty `nomadx-stays-transport.zip`, unused `TripMap.tsx` and dead service functions | Dead | ✅ removed |
| Premium tier, payments | Premature until people come back | Keep the hook, don't build the UI yet |

### Success metrics (instrument these first)
- **Activation:** % of signups who create a trip with an AI plan within 24 h (target 50%+)
- **Viral coefficient:** invited users who join ÷ trips created (target 2+)
- **Collaboration:** % of trips with 3+ members (target 40%+)
- **Retention:** % of trips with any edit 7+ days after creation (they're really using it)
- **Money:** % of trips with 5+ expenses logged (the habit that brings people back)
- **Cost:** AI cost per activated user

Events: `signup`, `trip_created`, `ai_plan_succeeded/failed`, `invite_link_copied`,
`invite_joined`, `stay_picked`, `expense_added`, `settle_viewed`.

### Monetization (later)
1. **Affiliate booking links** on stays and transport. No paywall, earns from day one of traction.
2. **NomadX Pro** (~₹99/trip or ₹299/year): unlimited AI plans and regenerations, "re-plan this day", offline PDF, multiple trip templates. The quota and `Subscription` hook are already in place.

---

## 7. Roadmap

**Week 0 (this branch):** security, bugs, invite links, quota, cleanup, honest landing page, templates.

**Weeks 1-2: launch-ready**
- Apply migrations 011 and 012 to prod; set Auth redirect URLs (see `docs/SETUP.md`)
- PostHog + Sentry with the events above
- Background AI generation + "plan ready" state; feed interests into the prompt
- Expense FK columns instead of note-matching; money to `numeric`
- CI (typecheck, lint, build) + unit tests for settle-up maths
- In-app feedback link / WhatsApp community

**Weeks 3-6: retention**
- "Regenerate this day" / "swap this place" with AI
- Group voting on stays and transport (members already pick; add 👍 counts)
- Duplicate a trip / start from a friend's shared trip
- Settle-up via UPI deep links (`upi://pay?...`) so "who owes whom" ends in payment
- PWA install + offline read of the itinerary

**Weeks 7-12: revenue and scale**
- Affiliate links; Razorpay for Pro
- Geocoding verification of AI places; per-city fare data to ground prices
- Admin dashboard (users, trips, AI cost)
- SEO: pre-rendered template and public-trip pages

---

## 8. What changed on this branch

**Database**
- `0000_full_schema.sql`: quoted camelCase columns (fresh setups work again)
- `011_security_rls.sql`: RLS on every table, role helpers, email privacy, `search_users()`, fixed signup trigger, owner-transfer guard, indexes
- `012_invite_links_and_ai_quota.sql`: `Trip.inviteCode`, `get_trip_invite` / `join_trip_by_code` / `reset_trip_invite_code`, `TRIP_JOINED` notification, `AiGeneration` table

**Edge functions**
- `generate-trip-plan`: authorization, idempotency (409), quota (429), usage logging, header API key, timeouts, correct model fallback, configurable CORS
- `public-trip`: fixed POI query

**Frontend**
- New pages: `/join/:code`, `/forgot-password`, `/reset-password`, `/privacy`, `/terms`
- Invite link card + Leave trip on the Members tab; "Add a NomadX user" is owner-only (matches the new RLS)
- Safe post-login redirects; ErrorBoundary; route code-splitting + vendor chunks
- Trip creator: template pre-fill via `?template=`, date validation, lands on the new trip, quota message
- India trip templates (`src/data/tripTemplates.ts`) replacing duplicated foreign mock data; templates page is now public
- Honest landing copy and features; dashboard spend fix; notification text unified
- Removed 28 unused UI components, 30 unused packages, dead services, an unused component, stale docs and an empty zip
- `npm run typecheck` added and passing; README and `docs/SETUP.md` rewritten
