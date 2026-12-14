// Run: node src/lib/bookingLinks.check.ts
import assert from "node:assert/strict";
import { affiliate, bookingUrl, mmtBusUrl, redbusUrl, ixigoTrainUrl } from "./bookingLinks.ts";

const stay = { name: "Zostel Rishikesh", location: "Tapovan" };
const stop = { arrival: "2027-01-15T00:00:00", departure: "2027-01-17T00:00:00" };

const b = new URL(bookingUrl(stay, stop, 5));
assert.equal(b.searchParams.get("ss"), "Zostel Rishikesh, Tapovan");
assert.equal(b.searchParams.get("checkin"), "2027-01-15");
assert.equal(b.searchParams.get("checkout"), "2027-01-17");
assert.equal(b.searchParams.get("group_adults"), "5");
assert.equal(b.searchParams.get("no_rooms"), "3");
// same-day stop: no dates (Booking rejects checkout == checkin)
assert.equal(new URL(bookingUrl(stay, { arrival: "2027-01-15", departure: "2027-01-15" })).searchParams.get("checkin"), null);

assert.equal(mmtBusUrl("New Delhi", "Rishikesh", "2027-01-15T00:00:00", "2026-12-14T10:00:00Z"),
  "https://www.makemytrip.com/bus/search/New%20Delhi/Rishikesh/15-01-2027");
assert.equal(mmtBusUrl("Delhi", "Jaipur", "2026-01-01", "2026-12-14T10:00:00Z"),
  "https://www.makemytrip.com/bus/search/Delhi/Jaipur"); // past date dropped
assert.equal(redbusUrl("New Delhi", "Rishikesh"), "https://www.redbus.in/bus-tickets/new-delhi-to-rishikesh");
assert.equal(ixigoTrainUrl("Delhi", "Haridwar"), "https://www.ixigo.com/by-train-rail/delhi-to-haridwar-by-train");

// affiliate: off by default, Booking gets its own id, other shops go through the network link
const r = redbusUrl("Delhi", "Jaipur");
assert.equal(affiliate(r, {}), r);
assert.equal(new URL(affiliate(b.toString(), { aid: "123", link: "https://net.example/?u={url}" })).searchParams.get("aid"), "123");
assert.equal(affiliate(r, { aid: "123", link: "https://net.example/?u={url}" }), "https://net.example/?u=" + encodeURIComponent(r));
assert.equal(affiliate(b.toString(), { link: "https://net.example/?u={url}" }).startsWith("https://net.example/?u=https%3A%2F%2Fwww.booking.com"), true);
assert.equal(affiliate(r, { link: "https://net.example/no-placeholder" }), r); // malformed link setting is ignored

console.log("bookingLinks ok");
