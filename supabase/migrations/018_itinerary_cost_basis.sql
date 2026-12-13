-- Itinerary costs had no stated basis. The AI quotes one traveler's price
-- (a meal, a ticket), but the Budget tab added them up as group totals, so
-- group trips looked cheaper than they are.
--
-- isPerPerson = true  -> cost is for one traveler; Budget multiplies by headcount
-- isPerPerson = false -> cost is already the group total (expenses people log)
ALTER TABLE public."ItineraryItem"
  ADD COLUMN "isPerPerson" boolean NOT NULL DEFAULT false;

-- Backfill: AI-generated items always carry a start time; costs logged from
-- the Budget tab never do. Users can flip any row in the Budget tab.
UPDATE public."ItineraryItem"
SET "isPerPerson" = true
WHERE "startTime" IS NOT NULL AND cost IS NOT NULL;
