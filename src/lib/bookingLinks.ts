// Outbound booking links. No imports, so `node src/lib/bookingLinks.check.ts` can test it.
//
// Affiliate ids are off until set on Vercel:
//   VITE_BOOKING_AID     Booking.com partner id, sent as `aid`.
//   VITE_AFFILIATE_LINK  an affiliate network's redirect link with {url} where the shop link goes
//                        (used for every shop without its own id above).

type Ids = { aid?: string; link?: string };
const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const IDS: Ids = { aid: env.VITE_BOOKING_AID, link: env.VITE_AFFILIATE_LINK };

export const earnsCommission = !!(IDS.aid || IDS.link);

export function affiliate(url: string, ids: Ids = IDS): string {
  const u = new URL(url);
  if (ids.aid && u.hostname.endsWith("booking.com")) {
    u.searchParams.set("aid", ids.aid);
    return u.toString();
  }
  return ids.link?.includes("{url}") ? ids.link.replace("{url}", encodeURIComponent(url)) : url;
}

const slug = (s: string | null | undefined) =>
  (s || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Stop dates come as "2027-01-15T00:00:00" (no timezone), so the first 10 characters are the day.
const day = (d?: string | null) => (d ? d.slice(0, 10) : "");

export const googleMapsUrl = (stay: { name: string; location: string | null }) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [stay.name, stay.location].filter(Boolean).join(", ")
  )}`;

export function bookingUrl(
  stay: { name: string; location: string | null },
  stop?: { arrival: string; departure: string },
  travelers = 1
): string {
  const u = new URL("https://www.booking.com/searchresults.html");
  u.searchParams.set("ss", [stay.name, stay.location].filter(Boolean).join(", "));
  if (stop && day(stop.departure) > day(stop.arrival)) {
    u.searchParams.set("checkin", day(stop.arrival));
    u.searchParams.set("checkout", day(stop.departure));
  }
  u.searchParams.set("group_adults", String(Math.max(1, travelers)));
  u.searchParams.set("no_rooms", String(Math.max(1, Math.ceil(travelers / 2))));
  return u.toString();
}

// RedBus ignores a date without its own city ids, so it gets the route page only.
export const redbusUrl = (from: string, to: string) =>
  `https://www.redbus.in/bus-tickets/${slug(from)}-to-${slug(to)}`;

// MakeMyTrip opens the search for that day; with no date (or a past one) it picks tomorrow.
export function mmtBusUrl(from: string, to: string, date?: string | null, today = new Date().toISOString()) {
  const d = day(date);
  const when = d && d >= day(today) ? `/${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : "";
  return `https://www.makemytrip.com/bus/search/${encodeURIComponent(from)}/${encodeURIComponent(to)}${when}`;
}

export const ixigoTrainUrl = (from: string, to: string) =>
  `https://www.ixigo.com/by-train-rail/${slug(from)}-to-${slug(to)}-by-train`;
