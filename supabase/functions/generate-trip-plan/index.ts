// @ts-ignore - Deno runtime imports
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
// @ts-ignore - Deno runtime imports
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://www.nomadx.site", // main address: nomadx.site and x-nomad.vercel.app redirect here
  "https://nomadx.site",
  "https://x-nomad.vercel.app",
  "http://localhost:8080",
  "http://127.0.0.1:8080", // second local session for two-account tests
];

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

declare const crypto: {
  randomUUID(): string;
};

// Override with `supabase secrets set AI_DAILY_LIMIT=10`.
const AI_DAILY_LIMIT = Number(Deno.env.get("AI_DAILY_LIMIT") ?? 5);

interface GeneratePlanRequest {
  tripId: string;
  title: string;
  startDate: string;
  endDate: string;
  budget?: number;
  currency?: string;
  description?: string;
  travelers?: number;
  origin?: string;
  destinations?: string[];
  styles?: string[];
  interests?: string[];
  // "redo": rewrite the activities of some days (all of them for "make it cheaper").
  mode?: "redo";
  days?: string[];
  cheaper?: boolean;
}

// Free text from the browser goes into the prompt: cap sizes, strip newlines
// so a field can't pose as a new prompt section.
const clean = (v: unknown, max = 80): string =>
  typeof v === "string" ? v.replace(/[\r\n]+/g, " ").trim().slice(0, max) : "";
const cleanList = (v: unknown, maxItems = 8): string[] =>
  Array.isArray(v) ? v.map((x) => clean(x)).filter(Boolean).slice(0, maxItems) : [];

// Only flash-lite: gemini-flash-latest hangs >120s (2026-09-03, again 2026-12-16)
// until Supabase kills the function, and 2.5/2.0-flash return 404 for new keys.
const GEMINI_MODEL = "gemini-flash-lite-latest";
const GEMINI_TRIES = 3;
// Supabase stopped the function at ~92s (546): give up before that, leaving time to save.
const GEMINI_DEADLINE_MS = 75_000;

// No "token" in these: the app shows "Authentication failed" for errors containing that word.
const TOO_LONG = "This trip is too long for the AI to plan in one go. Try fewer days or cities";
const BUSY = "The AI is busy right now. Try again in a minute";

// Structured output: with a schema Gemini can only write JSON of this shape. Without
// one it wrote `},{"accommodation"` mid-plan (2026-12-16). Only the fields the app saves.
const str = { type: "STRING" };
const num = { type: "NUMBER" };
const arr = (items: unknown) => ({ type: "ARRAY", items });
const obj = (properties: Record<string, unknown>) => ({
  type: "OBJECT",
  properties,
  required: Object.keys(properties),
  propertyOrdering: Object.keys(properties), // otherwise alphabetical: titles after costs
});
const stayTier = obj({ type: str, name: str, cost: num, currency: str, location: str });
const PLAN_SCHEMA = obj({
  cityStops: arr(obj({
    tempId: str, name: str, lat: num, lng: num, arrival: str, departure: str, order: { type: "INTEGER" }, notes: str,
  })),
  transportation: obj({
    routes: arr(obj({
      from: str, to: str,
      options: arr(obj({ mode: str, duration: str, cost: num, currency: str, tips: str })),
    })),
    localTransportOptions: arr(obj({ city: str, mode: str, cost: num, currency: str, duration: str, tips: str })),
  }),
  accommodation: arr(obj({ city: str, budget: stayTier, midrange: stayTier, unique: stayTier })),
  pois: arr(obj({
    tempId: str, cityTempId: str, name: str, lat: num, lng: num, style: str, category: str,
    description: str, cost: num, duration: str,
  })),
  itinerary: arr(obj({
    date: str,
    items: arr(obj({
      title: str, poiTempId: str,
      kind: { type: "STRING", enum: ["MOVE", "STAY", "FOOD", "SIGHT", "ACTIVITY", "REST"] }, // DB enum
      startTime: str, endTime: str, cost: num, notes: str,
    })),
  })),
});

/** Ask Gemini for JSON (shaped by `schema` when given); returns the parsed object or an error string. */
async function askGemini(prompt: string, apiKey: string, schema?: unknown): Promise<{ json?: any; error?: string }> {
  const deadline = Date.now() + GEMINI_DEADLINE_MS;
  let lastError = "";
  for (let i = 0; i < GEMINI_TRIES; i++) {
    // Free-tier keys get 503 "high demand" at random (1 in 6 in a test on 2026-12-16); a short wait usually clears it.
    if (i > 0) await new Promise((r) => setTimeout(r, 2000 * i));
    let attempt: Response;
    try {
      attempt = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(Math.max(1000, deadline - Date.now())),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.8,
              topK: 40,
              topP: 0.95,
              // A long multi-city plan passed 8192 and came back cut off mid-JSON.
              maxOutputTokens: 32768,
              responseMimeType: "application/json",
              ...(schema ? { responseSchema: schema } : {}),
            },
          }),
        }
      );
    } catch {
      return { error: BUSY }; // no answer before the deadline
    }
    if (attempt.ok) {
      const data = await attempt.json();
      // Cut off at the limit: the JSON is unfinished, so say why instead of a parse error.
      if (data.candidates?.[0]?.finishReason === "MAX_TOKENS") return { error: TOO_LONG };
      // A long answer can come in several parts; parts[0] alone is half a JSON. Skip "thought" parts.
      const parts: { text?: string; thought?: boolean }[] = data.candidates?.[0]?.content?.parts || [];
      const text = parts.filter((p) => !p.thought).map((p) => p.text || "").join("");
      const startIndex = text.indexOf("{");
      const endIndex = text.lastIndexOf("}");
      if (startIndex === -1 || endIndex < startIndex) return { error: "No valid JSON object found in AI response." };
      try {
        return { json: JSON.parse(text.substring(startIndex, endIndex + 1)) };
      } catch (e: any) {
        console.error("Unparseable AI answer:", JSON.stringify({
          finishReason: data.candidates?.[0]?.finishReason,
          parts: parts.length,
          chars: text.length,
          error: e.message,
          near: text.substring(startIndex).slice(Math.max(0, (Number(e.message.match(/position (\d+)/)?.[1]) || 0) - 200)).slice(0, 400),
          end: text.slice(-200),
        }));
        return { error: `Failed to parse AI response: ${e.message}` };
      }
    }
    lastError = await attempt.text();
    console.error(`Gemini try ${i + 1} failed (${attempt.status}):`, lastError);
    // Retry only when Google is busy (429) or failing (5xx). Other 4xx = our bug.
    if (attempt.status !== 429 && attempt.status < 500) return { error: lastError || "AI request failed" };
  }
  return { error: BUSY };
}

// AI sometimes sends time-only strings ("10:00"), which Postgres rejects for a
// timestamp column and which would fail a whole batch insert.
const toTimestamp = (dateStr: string | undefined, timeStr: unknown): string | null => {
  if (!timeStr || typeof timeStr !== "string") return null;
  const t = timeStr.trim();
  if (/^\d{4}-\d{2}-\d{2}(T| )/.test(t)) return t.replace(" ", "T");
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(t) && dateStr) {
    return `${dateStr}T${t.length <= 5 ? t.padStart(5, "0") + ":00" : t}`;
  }
  return null;
};

const ACTIVITY_KINDS = ["SIGHT", "FOOD", "ACTIVITY", "REST"];
const hhmm = (ts: string | null) => (ts ? String(ts).slice(11, 16) : "--:--");
const ymd = (ts: string) => String(ts).slice(0, 10);

/**
 * Rewrite the activities (not travel or check-in) of the given days.
 * cheaper=true is "make it cheaper"; false is "different ideas, same budget".
 * Returns the rows removed and added so the app can offer undo.
 */
async function redoDays(supabase: any, tripId: string, days: string[], cheaper: boolean, apiKey: string) {
  const { data: trip } = await supabase
    .from("Trip")
    .select("title, currency, budgetCap, totalTravelers")
    .eq("id", tripId)
    .single();
  const { data: stops } = await supabase
    .from("CityStop")
    .select("id, name, arrival, departure")
    .eq("tripId", tripId)
    .order("order");
  const { data: items } = await supabase
    .from("ItineraryItem")
    .select("*")
    .eq("tripId", tripId)
    .order("startTime");
  const allItems: any[] = items || [];
  const allStops: any[] = stops || [];
  const currency = trip?.currency || "INR";

  const stopFor = (d: string) =>
    allStops.find((s) => ymd(s.arrival) <= d && d < ymd(s.departure)) ||
    allStops.find((s) => ymd(s.arrival) <= d && d <= ymd(s.departure)) ||
    allStops[allStops.length - 1];

  const line = (i: any) =>
    `${hhmm(i.startTime)}-${hhmm(i.endTime)} ${clean(i.title, 80)} (${i.kind}${i.cost != null ? `, ${i.cost} ${currency} per person` : ""})`;

  const dayBlocks = days.map((d) => {
    const dayItems = allItems.filter((i) => ymd(i.day) === d);
    const kept = dayItems.filter((i) => !ACTIVITY_KINDS.includes(i.kind));
    const current = dayItems.filter((i) => ACTIVITY_KINDS.includes(i.kind));
    return `- ${d} in ${clean(stopFor(d)?.name || trip?.title, 60)}
  Keep as is (plan around these times): ${kept.map(line).join("; ") || "none"}
  Current activities to replace: ${current.map(line).join("; ") || "none"}`;
  });
  const elsewhere = allItems
    .filter((i) => !days.includes(ymd(i.day)) && ACTIVITY_KINDS.includes(i.kind))
    .map((i) => clean(i.title, 60))
    .slice(0, 40);

  const travelers = trip?.totalTravelers || 1;
  const prompt = `You are re-planning part of a budget group trip in India.

TRIP: ${clean(trip?.title, 120)} · ${travelers} traveler(s) · total budget ${trip?.budgetCap ? `${trip.budgetCap} ${currency} for the whole group` : "flexible"}

GOAL: ${cheaper
    ? "Make these days CHEAPER. Cut what one traveler spends on the activities by at least a third: free sights, walks, viewpoints, ghats and markets, street food and local eateries, skip paid extras. Keep the days fun and full."
    : "Suggest DIFFERENT activities and food from the current ones. Keep what one traveler spends on the day's activities within 20% of the current total, never much more."}

DAYS:
${dayBlocks.join("\n")}

Already planned on other days, don't repeat: ${elsewhere.join(", ") || "nothing"}

Return ONLY JSON (no markdown):
{"days":[{"date":"YYYY-MM-DD","items":[{"title":"...","kind":"SIGHT/FOOD/ACTIVITY/REST","startTime":"HH:MM","endTime":"HH:MM","cost":0,"notes":"tips","place":{"name":"...","lat":0,"lng":0}}]}]}

RULES:
- One entry per date above, 3-6 items each, fitted around the times to keep. Only SIGHT, FOOD, ACTIVITY or REST items: never repeat the travel or check-in items.
- cost is PER PERSON in ${currency} (one traveler's ticket or meal). Use 0 for free things. Realistic local prices.
- Real, specific places in that city with accurate coordinates in "place"; use null for "place" if there isn't one.`;

  const ai = await askGemini(prompt, apiKey);
  if (!ai.json) return { status: 502, body: { error: "Couldn't get new ideas from the AI. Try again.", details: ai.error } };

  const removed: any[] = [];
  const newItems: any[] = [];
  const newPois: any[] = [];
  for (const day of Array.isArray(ai.json.days) ? ai.json.days : []) {
    const d = typeof day?.date === "string" ? day.date.slice(0, 10) : "";
    if (!days.includes(d) || !Array.isArray(day.items)) continue;
    // Travel and check-in stay as they were; drop any the AI repeats.
    const fresh = day.items.filter(
      (it: any) =>
        typeof it?.title === "string" && it.title.trim() &&
        !["MOVE", "STAY"].includes(String(it.kind).toUpperCase())
    );
    if (!fresh.length) continue; // never empty a day
    const stop = stopFor(d);
    removed.push(...allItems.filter((i) => ymd(i.day) === d && ACTIVITY_KINDS.includes(i.kind)));
    for (const it of fresh.slice(0, 8)) {
      let poiId: string | null = null;
      const lat = Number(it.place?.lat), lng = Number(it.place?.lng);
      if (it.place?.name && Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng)) {
        poiId = crypto.randomUUID();
        newPois.push({
          id: poiId, tripId, cityStopId: stop?.id || null, name: clean(it.place.name, 120),
          lat, lng, description: null, cost: Number(it.cost) || 0,
        });
      }
      newItems.push({
        id: crypto.randomUUID(),
        tripId,
        day: d,
        title: clean(it.title, 120),
        kind: ACTIVITY_KINDS.includes(String(it.kind).toUpperCase()) ? String(it.kind).toUpperCase() : "ACTIVITY",
        startTime: toTimestamp(d, it.startTime),
        endTime: toTimestamp(d, it.endTime),
        cost: Number.isFinite(Number(it.cost)) ? Math.max(0, Number(it.cost)) : null,
        isPerPerson: true,
        notes: typeof it.notes === "string" ? it.notes.slice(0, 600) : null,
        poiId,
      });
    }
  }
  if (!newItems.length) return { status: 502, body: { error: "The AI didn't return a usable plan. Try again." } };

  if (newPois.length) {
    const { error } = await supabase.from("Poi").insert(newPois);
    if (error) {
      console.error("Redo: POI insert failed", error);
      newItems.forEach((i) => (i.poiId = null));
    }
  }
  const { data: added, error: addError } = await supabase.from("ItineraryItem").insert(newItems).select();
  if (addError) {
    console.error("Redo: insert failed", addError);
    return { status: 500, body: { error: "Couldn't save the new plan." } };
  }
  if (removed.length) {
    await supabase.from("ItineraryItem").delete().in("id", removed.map((i) => i.id));
  }
  const perPerson = (rows: any[]) => rows.reduce((n, i) => n + (Number(i.cost) || 0), 0);
  return {
    status: 200,
    body: { success: true, removed, added, before: perPerson(removed), after: perPerson(added || []) },
  };
}

serve(async (req: {
  headers: { get: (name: string) => string | null };
  method: string;
  json: () => Promise<GeneratePlanRequest>;
}) => {
  // --- SECRETS READ INSIDE THE HANDLER ---
  const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

  // Basic CORS handling
  const origin = req.headers.get("Origin") || "";
  const isAllowedOrigin = ALLOWED_ORIGINS.includes(origin);
  const corsHeaders: Record<string, string> = {
    "Access-Control-Allow-Origin": isAllowedOrigin
      ? origin
      : ALLOWED_ORIGINS[0],
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      req.headers.get("Access-Control-Request-Headers") ||
      "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Max-Age": "86400",
    "Access-Control-Expose-Headers": "Content-Length, Content-Type",
  };

  if (req.method === "OPTIONS") {
    // Preflight
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (!isAllowedOrigin) {
    return new Response(
      JSON.stringify({ error: "Origin not allowed" }),
      { status: 403, headers: corsHeaders }
    );
  }

  try {
    // --- VALIDATE ALL SECRETS ---
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({ error: "Supabase internal configuration error." }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    
    if (!GEMINI_API_KEY) {
      return new Response(
        JSON.stringify({ error: "Gemini API key not configured. Please set the secret in your Supabase project." }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Authorization header (client session token)
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // init supabase client (server-side)
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // verify user token provided by client
    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // parse request body
    const planRequest = await req.json();

    const isRedo = planRequest.mode === "redo";
    // required fields
    if (
      !planRequest.tripId ||
      (!isRedo && (!planRequest.title || !planRequest.startDate || !planRequest.endDate))
    ) {
      return new Response(
        JSON.stringify({
          error:
            "Missing required fields: tripId, title, startDate, endDate",
        }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const origin = clean(planRequest.origin);
    const destinations = cleanList(planRequest.destinations);
    const styles = cleanList(planRequest.styles);
    const interests = cleanList(planRequest.interests);
    const description = clean(planRequest.description, 600);

    // Only the trip owner or an EDITOR may generate into a trip: we write with
    // the service-role key below, which bypasses RLS.
    const { data: trip } = await supabase
      .from("Trip")
      .select("ownerId")
      .eq("id", planRequest.tripId)
      .maybeSingle();
    let canEdit = trip?.ownerId === user.id;
    if (trip && !canEdit) {
      const { data: member } = await supabase
        .from("TripMember")
        .select("role")
        .eq("tripId", planRequest.tripId)
        .eq("userId", user.id)
        .maybeSingle();
      canEdit = member?.role === "OWNER" || member?.role === "EDITOR";
    }
    if (!canEdit) {
      return new Response(
        JSON.stringify({ error: "Trip not found or you cannot edit it" }),
        { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Daily AI quota per user (counts attempts, so failures can't be looped).
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count: usedToday, error: quotaError } = await supabase
      .from("AiGeneration")
      .select("id", { count: "exact", head: true })
      .eq("userId", user.id)
      .gte("createdAt", since);
    if (quotaError) {
      console.error("Quota check failed:", quotaError);
      return new Response(
        JSON.stringify({ error: "Could not check AI quota" }),
        { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    if ((usedToday ?? 0) >= AI_DAILY_LIMIT) {
      return new Response(
        JSON.stringify({
          error: `You've used today's ${AI_DAILY_LIMIT} AI requests (new plans and redone days both count). Try again tomorrow.`,
        }),
        { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    await supabase
      .from("AiGeneration")
      .insert({ userId: user.id, tripId: planRequest.tripId });

    if (isRedo) {
      const days = (Array.isArray(planRequest.days) ? planRequest.days : [])
        .filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
        .slice(0, 21);
      if (!days.length) {
        return new Response(JSON.stringify({ error: "No days to redo" }), {
          status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
      const result = await redoDays(supabase, planRequest.tripId, days, planRequest.cheaper === true, GEMINI_API_KEY);
      return new Response(JSON.stringify(result.body), {
        status: result.status, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // compute days (inclusive)
    const start = new Date(planRequest.startDate);
    const end = new Date(planRequest.endDate);
    const days =
      Math.ceil(
        (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
      ) + 1;

    // Build prompt (same structure you provided)
    const prompt = `You are an expert travel planner specializing in budget-friendly, off-beat, and authentic travel experiences. Create a comprehensive, detailed travel plan for the following trip:

TRIP DETAILS:
- Title: ${clean(planRequest.title, 120)}
- Start Date: ${planRequest.startDate}
- End Date: ${planRequest.endDate}
- Duration: ${days} days
- Budget: ${planRequest.budget ? `${planRequest.budget} ${planRequest.currency || "INR"} (this is the TOTAL budget for the WHOLE group, not per person)` : "Flexible budget"}
- Number of Travelers: ${planRequest.travelers || 1}${planRequest.travelers && planRequest.travelers > 1 && planRequest.budget ? ` (per-person budget: about ${Math.round(planRequest.budget / planRequest.travelers)} ${planRequest.currency || "INR"})` : ""}
- Destinations: ${destinations.length ? destinations.join(", ") : "Infer from the title"}
- Starting from: ${origin || "Not given; assume the nearest major Indian city to the first destination"}
- Travel style: ${styles.length ? styles.join(", ") : "Budget backpacking"}
- Traveler interests: ${interests.length ? interests.join(", ") : "Not given"}
- Notes from the group: ${description || "None"}

OUTPUT FORMAT - Return ONLY valid JSON (no markdown, no code blocks) with this exact structure:

{
  "cityStops": [
    {
      "tempId": "c1",
      "name": "City Name",
      "lat": 40.7128,
      "lng": -74.0060,
      "arrival": "YYYY-MM-DD",
      "departure": "YYYY-MM-DD",
      "order": 1,
      "notes": "Why visit this city, what makes it special"
    }
  ],
  "transportation": {
    "routes": [
      {
        "from": "City A",
        "to": "City B",
        "options": [
          {
            "mode": "flight/train/bus/ferry",
            "duration": "12h · departs 9:00 PM overnight",
            "cost": 50,
            "currency": "INR",
            "tips": "Operator/class (e.g. Volvo AC sleeper), booking site, how far in advance to book"
          }
        ]
      }
    ],
    "localTransportOptions": [
      {
        "city": "City Name",
        "mode": "BIKE_RENTAL/SCOOTY_RENTAL/CAB/AUTO_RICKSHAW/METRO/BUS/WALK",
        "cost": 350,
        "currency": "INR",
        "duration": "Per day / per ride",
        "tips": "Where to rent, price negotiation, when this option makes sense"
      }
    ]
  },
  "accommodation": [
    {
      "city": "City Name",
      "budget": {
        "type": "hostel",
        "name": "Example Hostel",
        "cost": 20,
        "currency": "INR",
        "location": "Near city center"
      },
      "midrange": {
        "type": "hotel",
        "name": "Example Hotel",
        "cost": 60,
        "currency": "INR"
      },
      "unique": {
        "type": "homestay",
        "name": "Local Experience",
        "cost": 35,
        "currency": "INR"
      }
    }
  ],
  "pois": [
    {
      "tempId": "p1",
      "cityTempId": "c1",
      "name": "Attraction/Location Name",
      "lat": 40.7128,
      "lng": -74.0060,
      "style": "famous/offbeat",
      "category": "museum/beach/hiking/cultural",
      "description": "Why visit, what to expect",
      "cost": 10,
      "duration": "2-3 hours"
    }
  ],
  "itinerary": [
    {
      "date": "YYYY-MM-DD",
      "items": [
        {
          "title": "Activity Name",
          "poiTempId": "p1",
          "kind": "SIGHT/FOOD/ACTIVITY/MOVE/STAY/REST",
          "startTime": "09:00",
          "endTime": "11:00",
          "cost": 10,
          "notes": "Tips, what to bring, what to expect"
        }
      ]
    }
  ]
}

IMPORTANT:
- Return compact JSON: no indentation and no line breaks, so the whole plan fits in one answer
- Generate AT LEAST 12 POIs total (for a multi-day trip, aim for 5-8 per day) — a plan with only a handful of places is a failure
- Include a mix of famous AND off-beat locations (at least 30% off-beat/hidden gems)
- Every day in the itinerary MUST have 4-7 scheduled items with specific times
- An item's poiTempId is the tempId of the POI it visits, or "" when it isn't at a POI (meals at no listed place, travel)
- ITINERARY ITEM cost is PER PERSON: what ONE traveler pays for that meal, ticket, entry fee or activity. Never the group total; the app multiplies by the number of travelers. Use 0 for free things.
- For accommodation: ALWAYS give all three tiers (budget/midrange/unique) per city with REALISTIC prices for that city, real hostels/hotels/homestays where possible. COST BASIS MATTERS: hostel/dorm/guesthouse prices are PER PERSON PER NIGHT (a bed), hotel/homestay/apartment prices are PER ROOM PER NIGHT (a room that fits 2-3 people). The trip has ${planRequest.travelers || 1} traveler(s) — scale sensibly for the group.
- For transportation: ALWAYS include budget alternates — bike/scooty rentals, local buses, metro, autos — alongside cabs and flights, with realistic per-day or per-ride costs and money-saving tips. COST BASIS: bus/train/flight/metro/ferry prices are PER PERSON; cab/taxi/car prices are PER VEHICLE (total for the group, one cab fits 4).
- TRANSPORT PRICES MUST BE REALISTIC INDIA FARES, not guesses. Use these anchors: private cab = about ₹12-16 per km TOTAL for the vehicle (a 200 km hill route = ₹3000-4500 one way, a sedan fits 4); shared sumo/jeep on hill routes = ₹500-900 PER PERSON; state/private bus = about ₹1-1.5 per km per person AC, less for non-AC (a 300 km Volvo = ₹700-1200 per person); train Sleeper/3AC by distance (e.g. 250 km = ₹150-600 per person); never quote a cab fare higher than what a whole Volvo bus for the same route would cost per person. Quote the CHEAPEST realistic option set, budget travelers do not take flights for under 500 km routes.
- ORIGIN: the trip starts and ends at the starting city. Day 1 begins with getting from there to the first destination and the last day ends with getting back; include both legs in transportation.routes.
- STYLE: let the travel style and interests decide the mix of activities, the stay tier you favour, and the pace.
- ROUND TRIPS: for every intercity leg the travelers will come back on, ALSO include the reverse route (to→from) with its own options — a hill trip needs the return leg bookable too. Mark directions clearly, e.g. "Rishikesh to Sonprayag" and "Sonprayag to Rishikesh".
- Bus/train options must include typical DEPARTURE TIMES in duration (e.g. "12h · departs 9:30 PM overnight") and the operator/class in tips, the way RedBus or MakeMyTrip list them.
- Provide realistic coordinates (lat/lng) for all locations
- Ensure all dates are within the trip duration
- Make activities budget-friendly but also include premium options
- Be specific with locations, not generic
- Include practical tips and insider knowledge
- Consider the number of travelers in recommendations`;

    const ai = await askGemini(prompt, GEMINI_API_KEY, PLAN_SCHEMA);
    if (!ai.json) {
      return new Response(
        JSON.stringify({
          error: ai.error === TOO_LONG || ai.error === BUSY ? ai.error : "Failed to generate travel plan",
          details: ai.error,
        }),
        { status: ai.error === BUSY ? 503 : 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }
    const travelPlan: any = ai.json;

    // --- SAVE DATA TO DATABASE ---
    const savedData: Record<string, any> = {};

    // Helper maps to convert AI tempIds to DB UUIDs
    const cityTempIdToDbIdMap = new Map<string, string>();
    const poiTempIdToDbIdMap = new Map<string, string>();

    // 1) CityStops
    if (Array.isArray(travelPlan.cityStops) && travelPlan.cityStops.length) {
      const cityStopPayload: any[] = travelPlan.cityStops.map(
        (stop: any, index: number) => {
          const newId = crypto.randomUUID();
          cityTempIdToDbIdMap.set(stop.tempId, newId);
          return {
            id: newId,
            tripId: planRequest.tripId,
            name: stop.name || `City ${index + 1}`,
            lat: stop.lat ?? 0,
            lng: stop.lng ?? 0,
            arrival: stop.arrival || planRequest.startDate,
            departure: stop.departure || planRequest.endDate,
            order: stop.order ?? index,
            notes: stop.notes || null,
          };
        }
      );

      const { data: cityStops, error: cityStopsError } = await supabase
        .from("CityStop")
        .insert(cityStopPayload)
        .select();

      savedData.cityStops = cityStops || [];
      if (cityStopsError) console.error("Error saving city stops:", cityStopsError);
    }

    // 2) POIs
    if (Array.isArray(travelPlan.pois) && travelPlan.pois.length) {
      const poiPayload: any[] = travelPlan.pois.map((poi: any) => {
        const newId = crypto.randomUUID();
        poiTempIdToDbIdMap.set(poi.tempId, newId);
        return {
          id: newId,
          tripId: planRequest.tripId,
          name: poi.name,
          lat: poi.lat ?? 0,
          lng: poi.lng ?? 0,
          cityStopId: cityTempIdToDbIdMap.get(poi.cityTempId) || null,
          tags: poi.style ? [poi.style, poi.category].filter(Boolean) : null,
          photoUrl: poi.photoUrl || null,
          websiteUrl: poi.websiteUrl || null,
          rating: poi.rating ?? null,
          priceLevel: poi.priceLevel ?? null,
          externalId: null,
          description: poi.description || null,
          cost: poi.cost ?? null,
          duration: poi.duration || null,
        };
      });

      const { data: pois, error: poisError } = await supabase
        .from("Poi")
        .insert(poiPayload)
        .select();

      savedData.pois = pois || [];
      if (poisError) console.error("Error saving POIs:", poisError);
    }

    // 3) Itinerary items
    if (Array.isArray(travelPlan.itinerary) && travelPlan.itinerary.length) {
      const itineraryItemsPayload: any[] = [];
      travelPlan.itinerary.forEach((day: any) => {
        if (Array.isArray(day.items)) {
          day.items.forEach((item: any) => {
            itineraryItemsPayload.push({
              id: crypto.randomUUID(),
              tripId: planRequest.tripId,
              day: day.date || planRequest.startDate,
              title: item.title,
              kind: item.kind || "ACTIVITY",
              startTime: toTimestamp(day.date, item.startTime),
              endTime: toTimestamp(day.date, item.endTime),
              cost: item.cost ?? null,
              isPerPerson: true, // prompt asks for one traveler's price
              notes: item.notes || null,
              poiId: poiTempIdToDbIdMap.get(item.poiTempId) || null,
            });
          });
        }
      });

      if (itineraryItemsPayload.length) {
        const { data: items, error: itemsError } = await supabase
          .from("ItineraryItem")
          .insert(itineraryItemsPayload)
          .select();

        if (itemsError) {
          // Don't let one bad row nuke the batch — retry row by row
          console.error("Batch itinerary insert failed, falling back to per-row:", itemsError);
          const okRows: any[] = [];
          for (const row of itineraryItemsPayload) {
            const { data: one, error: oneErr } = await supabase
              .from("ItineraryItem")
              .insert(row)
              .select();
            if (oneErr) {
              console.error("Dropping invalid itinerary row:", row.title, oneErr.message);
            } else if (one) {
              okRows.push(...one);
            }
          }
          savedData.itineraryItems = okRows;
        } else {
          savedData.itineraryItems = items || [];
        }
      } else {
        savedData.itineraryItems = [];
      }
    }

    // 4) Stays (accommodation tiers per city)
    const cityNameToDbId = new Map<string, string>();
    savedData.cityStops?.forEach((cs: any) => {
      if (cs?.name) cityNameToDbId.set(cs.name.toLowerCase(), cs.id);
    });

    if (Array.isArray(travelPlan.accommodation) && travelPlan.accommodation.length) {
      const stayPayload: any[] = [];
      travelPlan.accommodation.forEach((cityAcc: any) => {
        const cityStopId = cityNameToDbId.get((cityAcc.city || "").toLowerCase()) || null;
        for (const tier of ["budget", "midrange", "unique"]) {
          const opt = cityAcc[tier];
          if (!opt || opt.cost == null) continue;
          const stayType = (opt.type || tier).toUpperCase();
          // hostel/dorm/guesthouse = per person (a bed); hotel/homestay/apartment = per room
          const isPerPerson = /HOSTEL|DORM|GUESTHOUSE|BACKPACKER|BUNK/.test(stayType);
          stayPayload.push({
            id: crypto.randomUUID(),
            tripId: planRequest.tripId,
            cityStopId,
            name: opt.name || `${tier} stay`,
            type: stayType,
            tier: tier.toUpperCase(),
            costPerNight: Number(opt.cost) || 0,
            currency: opt.currency || planRequest.currency || "INR",
            location: opt.location || null,
            description: null,
            nights: 0,
            isPerPerson,
          });
        }
      });

      if (stayPayload.length) {
        const { data: stays, error: staysError } = await supabase
          .from("Stay")
          .insert(stayPayload)
          .select();
        savedData.stays = stays || [];
        if (staysError) console.error("Error saving stays:", staysError);
      }
    }

    // 5) Transport options (intercity routes + local alternatives)
    const transportPayload: any[] = [];
    // shared-vehicle modes cost per vehicle (total for the group), the rest are per person
    const perVehicleModes = /^(CAB|TAXI|CAR|PRIVATE_CAR|RENTAL_CAR|AUTO_RICKSHAW|AUTO)$/;
    if (Array.isArray(travelPlan.transportation?.routes)) {
      travelPlan.transportation.routes.forEach((route: any) => {
        if (Array.isArray(route.options)) {
          route.options.forEach((opt: any) => {
            const mode = (opt.mode || "TRANSPORT").toUpperCase();
            transportPayload.push({
              id: crypto.randomUUID(),
              tripId: planRequest.tripId,
              mode,
              scope: "INTERCITY",
              fromCity: route.from || null,
              toCity: route.to || null,
              cost: opt.cost ?? null,
              currency: opt.currency || planRequest.currency || "INR",
              duration: opt.duration || null,
              tips: opt.tips || null,
              selected: false,
              isPerPerson: !perVehicleModes.test(mode),
            });
          });
        }
      });
    }
    if (Array.isArray(travelPlan.transportation?.localTransportOptions)) {
      travelPlan.transportation.localTransportOptions.forEach((opt: any) => {
        const mode = (opt.mode || "LOCAL").toUpperCase();
        transportPayload.push({
          id: crypto.randomUUID(),
          tripId: planRequest.tripId,
          mode,
          scope: "LOCAL",
          fromCity: opt.city || null,
          toCity: null,
          cost: opt.cost ?? null,
          currency: opt.currency || planRequest.currency || "INR",
          duration: opt.duration || null,
          tips: opt.tips || null,
          selected: false,
          isPerPerson: !perVehicleModes.test(mode),
        });
      });
    }
    if (transportPayload.length) {
      const { data: transport, error: transportError } = await supabase
        .from("TransportOption")
        .insert(transportPayload)
        .select();
      savedData.transportOptions = transport || [];
      if (transportError) console.error("Error saving transport options:", transportError);
    }

    // NOTE: no auto expense estimates — expenses come only from user picks.

    // Return the generated plan and saved DB records
    return new Response(
      JSON.stringify({
        success: true,
        tripId: planRequest.tripId,
        plan: travelPlan,
        saved: savedData,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: any) {
    console.error("Error in generate-trip-plan:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error", details: error?.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});