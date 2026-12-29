// Supabase pauses Free plan projects whose database gets too few queries in a
// week. vercel.json calls this four times a day, so a week without users doesn't
// take the app down. It only reads: it looks up an invite code that doesn't exist.
// A failure returns 500, so it shows up in Vercel's cron logs.

export const config = { runtime: "edge" };

export default async function handler() {
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  const res = await fetch(`${process.env.VITE_SUPABASE_URL}/rest/v1/rpc/trip_invite_card`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ c: "keep-alive" }),
  });
  return new Response(res.ok ? "ok" : `Supabase returned ${res.status}`, {
    status: res.ok ? 200 : 500,
    headers: { "cache-control": "no-store" },
  });
}
