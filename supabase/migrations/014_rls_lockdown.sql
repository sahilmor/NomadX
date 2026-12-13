-- Lock down every public table.
--
-- Found live on 2026-12-13: RLS was DISABLED on CityStop, Expense,
-- ItineraryItem, Poi, SplitShare, TripMember, friends, notifications and
-- Subscription, while anon + authenticated held full table privileges. Anyone
-- with the public anon key (it ships in the JS bundle) could read, edit or
-- delete all of that data without logging in. Trip was owner-only, so invited
-- members couldn't load trips they were added to.
--
-- Access model (mirrors the app):
--   member  = trip owner, or any TripMember row for the trip
--   editor  = owner, or TripMember role OWNER/EDITOR
--   Plan data (stops, POIs, itinerary, stays, transport): members read, editors write
--   Money (expenses, splits): members read and write. Whoever travels logs spend.
--   Membership: members read, owner manages, a member may leave
--   Trip: members read, editors update, owner deletes

-- ---------------------------------------------------------------------------
-- Helper. SECURITY DEFINER so policies on TripMember can ask about TripMember
-- without recursing into their own RLS.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trip_role(t text)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM "Trip" WHERE id = t AND "ownerId" = auth.uid()::text)
      THEN 'OWNER'
    ELSE (SELECT role::text FROM "TripMember"
          WHERE "tripId" = t AND "userId" = auth.uid()::text
          LIMIT 1)
  END;
$$;
REVOKE ALL ON FUNCTION public.trip_role(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trip_role(text) TO authenticated;

-- Nothing in the app queries tables while logged out (public share pages go
-- through the public-trip edge function with the service role).
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;

-- ---------------------------------------------------------------------------
-- Trip
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can read own trips"   ON "Trip";
DROP POLICY IF EXISTS "Users can update own trips" ON "Trip";
-- keep: "Users can create own trips" (INSERT, ownerId = me)
-- keep: "Users can delete own trips" (DELETE, ownerId = me)

-- ownerId check first: trip_role() can't see a row inserted in the same
-- statement, and createTrip does insert().select().
CREATE POLICY "Members can read trips" ON "Trip" FOR SELECT TO authenticated
  USING ("ownerId" = auth.uid()::text OR trip_role(id) IS NOT NULL);
CREATE POLICY "Editors can update trips" ON "Trip" FOR UPDATE TO authenticated
  USING (trip_role(id) IN ('OWNER', 'EDITOR'))
  WITH CHECK (trip_role(id) IN ('OWNER', 'EDITOR'));

-- Editors must not be able to reassign ownership.
REVOKE UPDATE ON "Trip" FROM authenticated;
GRANT UPDATE (title, "startDate", "endDate", "budgetCap", currency, visibility,
              "publicId", "totalTravelers", "updatedAt")
  ON "Trip" TO authenticated;

-- ---------------------------------------------------------------------------
-- TripMember
-- ---------------------------------------------------------------------------
ALTER TABLE "TripMember" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can see the member list" ON "TripMember" FOR SELECT TO authenticated
  USING (trip_role("tripId") IS NOT NULL);
CREATE POLICY "Owner adds members" ON "TripMember" FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM "Trip" t WHERE t.id = "tripId" AND t."ownerId" = auth.uid()::text));
CREATE POLICY "Owner updates members" ON "TripMember" FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM "Trip" t WHERE t.id = "tripId" AND t."ownerId" = auth.uid()::text));
CREATE POLICY "Owner removes members, members can leave" ON "TripMember" FOR DELETE TO authenticated
  USING ("userId" = auth.uid()::text
         OR EXISTS (SELECT 1 FROM "Trip" t WHERE t.id = "tripId" AND t."ownerId" = auth.uid()::text));

-- ---------------------------------------------------------------------------
-- Plan data: members read, editors write
-- ---------------------------------------------------------------------------
ALTER TABLE "CityStop"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Poi"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ItineraryItem" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read" ON "CityStop" FOR SELECT TO authenticated
  USING (trip_role("tripId") IS NOT NULL);
CREATE POLICY "Editors write" ON "CityStop" FOR ALL TO authenticated
  USING (trip_role("tripId") IN ('OWNER', 'EDITOR'))
  WITH CHECK (trip_role("tripId") IN ('OWNER', 'EDITOR'));

CREATE POLICY "Members read" ON "Poi" FOR SELECT TO authenticated
  USING (trip_role("tripId") IS NOT NULL);
CREATE POLICY "Editors write" ON "Poi" FOR ALL TO authenticated
  USING (trip_role("tripId") IN ('OWNER', 'EDITOR'))
  WITH CHECK (trip_role("tripId") IN ('OWNER', 'EDITOR'));

CREATE POLICY "Members read" ON "ItineraryItem" FOR SELECT TO authenticated
  USING (trip_role("tripId") IS NOT NULL);
CREATE POLICY "Editors write" ON "ItineraryItem" FOR ALL TO authenticated
  USING (trip_role("tripId") IN ('OWNER', 'EDITOR'))
  WITH CHECK (trip_role("tripId") IN ('OWNER', 'EDITOR'));

-- Stay / TransportOption already had RLS, but writes were owner-only.
DROP POLICY IF EXISTS "Trip members can view stays"     ON "Stay";
DROP POLICY IF EXISTS "Trip owner can manage stays"     ON "Stay";
DROP POLICY IF EXISTS "Trip members can view transport" ON "TransportOption";
DROP POLICY IF EXISTS "Trip owner can manage transport" ON "TransportOption";

CREATE POLICY "Members read" ON "Stay" FOR SELECT TO authenticated
  USING (trip_role("tripId") IS NOT NULL);
CREATE POLICY "Editors write" ON "Stay" FOR ALL TO authenticated
  USING (trip_role("tripId") IN ('OWNER', 'EDITOR'))
  WITH CHECK (trip_role("tripId") IN ('OWNER', 'EDITOR'));

CREATE POLICY "Members read" ON "TransportOption" FOR SELECT TO authenticated
  USING (trip_role("tripId") IS NOT NULL);
CREATE POLICY "Editors write" ON "TransportOption" FOR ALL TO authenticated
  USING (trip_role("tripId") IN ('OWNER', 'EDITOR'))
  WITH CHECK (trip_role("tripId") IN ('OWNER', 'EDITOR'));

-- ---------------------------------------------------------------------------
-- Money: every member can log and settle
-- ---------------------------------------------------------------------------
ALTER TABLE "Expense"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SplitShare" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members manage expenses" ON "Expense" FOR ALL TO authenticated
  USING (trip_role("tripId") IS NOT NULL)
  WITH CHECK (trip_role("tripId") IS NOT NULL);

CREATE POLICY "Members manage splits" ON "SplitShare" FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM "Expense" e
                 WHERE e.id = "expenseId" AND trip_role(e."tripId") IS NOT NULL))
  WITH CHECK (EXISTS (SELECT 1 FROM "Expense" e
                      WHERE e.id = "expenseId" AND trip_role(e."tripId") IS NOT NULL));

-- ---------------------------------------------------------------------------
-- friends: both sides see it; sender creates; either side updates or removes
-- ---------------------------------------------------------------------------
ALTER TABLE friends ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Both sides read" ON friends FOR SELECT TO authenticated
  USING (user_id = auth.uid()::text OR friend_id = auth.uid()::text);
CREATE POLICY "Create as yourself" ON friends FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid()::text);
CREATE POLICY "Both sides update" ON friends FOR UPDATE TO authenticated
  USING (user_id = auth.uid()::text OR friend_id = auth.uid()::text);
CREATE POLICY "Both sides delete" ON friends FOR DELETE TO authenticated
  USING (user_id = auth.uid()::text OR friend_id = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- notifications: recipient owns them; the sender may create (as themselves)
-- and read back what they just sent (insert().select() in the app)
-- ---------------------------------------------------------------------------
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Recipient or sender reads" ON notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid()::text OR actor_id = auth.uid()::text);
CREATE POLICY "Send as yourself" ON notifications FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid()::text);
CREATE POLICY "Recipient updates" ON notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid()::text);
CREATE POLICY "Recipient deletes" ON notifications FOR DELETE TO authenticated
  USING (user_id = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Subscription: read your own; writes only via a future payments webhook
-- (service role)
-- ---------------------------------------------------------------------------
ALTER TABLE "Subscription" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own subscription" ON "Subscription" FOR SELECT TO authenticated
  USING ("userId" = auth.uid()::text);
