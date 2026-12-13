# NomadX: AI group-trip planner for India

**Live app:** [x-nomade.vercel.app](https://x-nomade.vercel.app)

Describe a trip and get a day-by-day plan with real stays and realistic
bus, train and cab fares. Invite the group with one link, decide on stays and
transport together, and split every expense, all in one place.

## What it does

- **AI plan in about a minute.** Cities, places, a timed itinerary, three stay tiers per city, intercity and local transport options (Google Gemini).
- **Pick stays and transport.** Every pick updates the trip budget automatically.
- **Invite by link.** Share `/join/<code>` in the group chat. Friends sign up and land in the trip as editors.
- **Live collaboration.** Members see each other's edits in real time.
- **Split and settle.** Equal, percentage or custom splits, per-person or group costs, who-owes-whom.
- **Day-by-day map, share link and PDF export.**
- **Trip templates** for popular Indian trips that pre-fill the planner.

## Tech stack

React 18 + TypeScript + Vite, Tailwind + shadcn/ui, TanStack Query,
Supabase (Postgres with RLS, Auth, Realtime, Edge Functions), Google Gemini,
Leaflet.

## Getting started

```bash
npm install
cp .env.example .env   # add your Supabase URL + anon key
npm run dev            # http://localhost:8080
```

Database migrations, edge functions, secrets and auth redirect settings are
covered in **[docs/SETUP.md](docs/SETUP.md)**.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |

## Product docs

- [docs/PRODUCT_AUDIT_AND_MVP.md](docs/PRODUCT_AUDIT_AND_MVP.md): audit, MVP scope and roadmap
