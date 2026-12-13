// Link previews for shared trip and invite links.
//
// The app is a single-page app, so every URL serves the same index.html and
// WhatsApp/Telegram/etc. would show the generic NomadX card. vercel.json
// sends link-preview crawlers (by user agent) for /t/:id and /join/:code
// here instead; people still get the normal app.

export const config = { runtime: "edge" };

const SITE = "https://x-nomad.vercel.app";
const IMAGE = `${SITE}/logo-2025.png`;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// DB timestamps carry no timezone; read the calendar date only.
const date = (d) => new Date(`${String(d).slice(0, 10)}T00:00:00Z`);

const fmt = (d) =>
  date(d).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" });

const days = (a, b) => Math.round((date(b) - date(a)) / 86400000) + 1;

const page = ({ title, description, url }) =>
  new Response(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="NomadX">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${IMAGE}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${IMAGE}">
</head><body><a href="${esc(url)}">${esc(title)}</a></body></html>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, max-age=300",
      },
    }
  );

const fallback = (url) =>
  page({
    title: "NomadX: plan budget group trips",
    description: "AI trip plans with real Indian prices, split costs with your group.",
    url,
  });

export default async function handler(req) {
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const id = (searchParams.get("id") || "").slice(0, 64);
  const base = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  const headers = { apikey: key, Authorization: `Bearer ${key}` };

  try {
    if (kind === "t") {
      const url = `${SITE}/t/${encodeURIComponent(id)}`;
      const res = await fetch(`${base}/functions/v1/public-trip?publicId=${encodeURIComponent(id)}`, { headers });
      if (!res.ok) return fallback(url);
      const { trip, cityStops } = await res.json();
      const route = (cityStops || []).map((c) => c.name).join(" → ");
      return page({
        title: `${trip.title} · ${days(trip.startDate, trip.endDate)} days`,
        description: `${fmt(trip.startDate)} – ${fmt(trip.endDate)}${route ? ` · ${route}` : ""}. Day-by-day plan on NomadX.`,
        url,
      });
    }

    if (kind === "join") {
      const url = `${SITE}/join/${encodeURIComponent(id)}`;
      const res = await fetch(`${base}/rest/v1/rpc/trip_invite_card`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ c: id }),
      });
      const [card] = res.ok ? await res.json() : [];
      if (!card) return fallback(url);
      const members = card.member_count === 1 ? "1 member" : `${card.member_count} members`;
      return page({
        title: `Join "${card.title}" on NomadX`,
        description: `${card.owner_name || "A friend"} invited you to plan this trip · ${fmt(card.start_date)} – ${fmt(card.end_date)} · ${members}`,
        url,
      });
    }
  } catch {
    // fall through to the generic card
  }
  return fallback(SITE);
}
