-- 011: Security hardening
--
-- Before this migration only User, Trip, Stay and TransportOption had Row
-- Level Security. Every other table (Expense, SplitShare, ItineraryItem, Poi,
-- CityStop, TripMember, friends, notifications, Subscription and the legacy
-- NextAuth tables) was readable AND writable by anyone holding the public
-- anon key, which ships inside the JS bundle.
--
-- Also fixed here:
--   * Trip members could not SELECT the trip itself (owner-only policy).
--   * EDITOR members could not pick stays/transport (owner-only policies).
--   * Every logged-in user could read every other user's email address.
--   * The signup trigger ignored the chosen username, so it stayed NULL.
--
-- Access model:
--   owner   - everything, incl. members/sharing/delete
--   EDITOR  - edit the plan (cities, POIs, itinerary, stays, transport)
--   VIEWER  - read the plan
--   any member - log expenses and manage splits (money is everyone's business)

-- ============ HELPERS ============
-- SECURITY DEFINER so policies can look at Trip/TripMember without
-- recursing into those tables' own policies.

CREATE OR REPLACE FUNCTION public.is_trip_owner(p_trip_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM "Trip" t WHERE t.id = p_trip_id AND t."ownerId" = auth.uid()::text
  );
$$;

CREATE OR REPLACE FUNCTION public.is_trip_member(p_trip_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_trip_owner(p_trip_id) OR EXISTS (
    SELECT 1 FROM "TripMember" m
    WHERE m."tripId" = p_trip_id AND m."userId" = auth.uid()::text
  );
$$;

CREATE OR REPLACE FUNCTION public.can_edit_trip(p_trip_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_trip_owner(p_trip_id) OR EXISTS (
    SELECT 1 FROM "TripMember" m
    WHERE m."tripId" = p_trip_id AND m."userId" = auth.uid()::text
      AND m.role IN ('OWNER', 'EDITOR')
  );
$$;

CREATE OR REPLACE FUNCTION public.expense_trip_id(p_expense_id text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT "tripId" FROM "Expense" WHERE id = p_expense_id;
$$;

REVOKE ALL ON FUNCTION public.is_trip_owner(text), public.is_trip_member(text),
  public.can_edit_trip(text), public.expense_trip_id(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_trip_owner(text), public.is_trip_member(text),
  public.can_edit_trip(text), public.expense_trip_id(text) TO authenticated;

-- ============ TRIP ============
DROP POLICY IF EXISTS "Users can read own trips" ON "Trip";
DROP POLICY IF EXISTS "Users can update own trips" ON "Trip";
DROP POLICY IF EXISTS "Trip members can read trip" ON "Trip";
DROP POLICY IF EXISTS "Trip editors can update trip" ON "Trip";

CREATE POLICY "Trip members can read trip" ON "Trip" FOR SELECT TO authenticated
  USING (public.is_trip_member(id));
CREATE POLICY "Trip editors can update trip" ON "Trip" FOR UPDATE TO authenticated
  USING (public.can_edit_trip(id)) WITH CHECK (public.can_edit_trip(id));
-- (insert/delete stay owner-only from 001)

-- Editors may update the trip, but only the owner may hand it over.
CREATE OR REPLACE FUNCTION public.prevent_trip_owner_change()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."ownerId" IS DISTINCT FROM OLD."ownerId"
     AND OLD."ownerId" IS DISTINCT FROM auth.uid()::text
     AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Only the trip owner can transfer ownership';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trip_owner_guard ON "Trip";
CREATE TRIGGER trip_owner_guard BEFORE UPDATE ON "Trip"
  FOR EACH ROW EXECUTE FUNCTION public.prevent_trip_owner_change();

-- ============ PLAN TABLES (members read, editors write) ============
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['CityStop', 'Poi', 'ItineraryItem', 'Stay', 'TransportOption'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Members read %s" ON %I', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Editors write %s" ON %I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "Members read %s" ON %I FOR SELECT TO authenticated USING (public.is_trip_member("tripId"))',
      tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "Editors write %s" ON %I FOR ALL TO authenticated USING (public.can_edit_trip("tripId")) WITH CHECK (public.can_edit_trip("tripId"))',
      tbl, tbl);
  END LOOP;
END $$;

-- superseded owner-only policies from 002
DROP POLICY IF EXISTS "Trip members can view stays" ON "Stay";
DROP POLICY IF EXISTS "Trip owner can manage stays" ON "Stay";
DROP POLICY IF EXISTS "Trip members can view transport" ON "TransportOption";
DROP POLICY IF EXISTS "Trip owner can manage transport" ON "TransportOption";

-- ============ EXPENSE ============
ALTER TABLE "Expense" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members read expenses" ON "Expense";
DROP POLICY IF EXISTS "Members add expenses" ON "Expense";
DROP POLICY IF EXISTS "Payer or editors change expenses" ON "Expense";
DROP POLICY IF EXISTS "Payer or editors delete expenses" ON "Expense";

CREATE POLICY "Members read expenses" ON "Expense" FOR SELECT TO authenticated
  USING (public.is_trip_member("tripId"));
CREATE POLICY "Members add expenses" ON "Expense" FOR INSERT TO authenticated
  WITH CHECK (public.is_trip_member("tripId"));
CREATE POLICY "Payer or editors change expenses" ON "Expense" FOR UPDATE TO authenticated
  USING (public.is_trip_member("tripId") AND ("payerId" = auth.uid()::text OR public.can_edit_trip("tripId")))
  WITH CHECK (public.is_trip_member("tripId"));
CREATE POLICY "Payer or editors delete expenses" ON "Expense" FOR DELETE TO authenticated
  USING (public.is_trip_member("tripId") AND ("payerId" = auth.uid()::text OR public.can_edit_trip("tripId")));

-- ============ SPLITSHARE ============
ALTER TABLE "SplitShare" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members manage splits" ON "SplitShare";
CREATE POLICY "Members manage splits" ON "SplitShare" FOR ALL TO authenticated
  USING (public.is_trip_member(public.expense_trip_id("expenseId")))
  WITH CHECK (public.is_trip_member(public.expense_trip_id("expenseId")));

-- ============ TRIPMEMBER ============
ALTER TABLE "TripMember" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members see co-members" ON "TripMember";
DROP POLICY IF EXISTS "Owner adds members" ON "TripMember";
DROP POLICY IF EXISTS "Owner updates members" ON "TripMember";
DROP POLICY IF EXISTS "Owner removes members or member leaves" ON "TripMember";

CREATE POLICY "Members see co-members" ON "TripMember" FOR SELECT TO authenticated
  USING (public.is_trip_member("tripId"));
CREATE POLICY "Owner adds members" ON "TripMember" FOR INSERT TO authenticated
  WITH CHECK (public.is_trip_owner("tripId"));
CREATE POLICY "Owner updates members" ON "TripMember" FOR UPDATE TO authenticated
  USING (public.is_trip_owner("tripId")) WITH CHECK (public.is_trip_owner("tripId"));
CREATE POLICY "Owner removes members or member leaves" ON "TripMember" FOR DELETE TO authenticated
  USING (public.is_trip_owner("tripId") OR "userId" = auth.uid()::text);

-- ============ FRIENDS ============
ALTER TABLE friends ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "See own friendships" ON friends;
DROP POLICY IF EXISTS "Send requests or accept back" ON friends;
DROP POLICY IF EXISTS "Recipient answers request" ON friends;
DROP POLICY IF EXISTS "Either side removes" ON friends;

CREATE POLICY "See own friendships" ON friends FOR SELECT TO authenticated
  USING (user_id = auth.uid()::text OR friend_id = auth.uid()::text);
-- You can only create rows as yourself; an 'accepted' row is only allowed as
-- the mirror of a request the other person already sent you.
CREATE POLICY "Send requests or accept back" ON friends FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()::text AND friend_id <> user_id AND (
      lower(status) = 'pending' OR EXISTS (
        SELECT 1 FROM friends f
        WHERE f.user_id = friends.friend_id AND f.friend_id = auth.uid()::text
      )
    )
  );
CREATE POLICY "Recipient answers request" ON friends FOR UPDATE TO authenticated
  USING (friend_id = auth.uid()::text) WITH CHECK (friend_id = auth.uid()::text);
CREATE POLICY "Either side removes" ON friends FOR DELETE TO authenticated
  USING (user_id = auth.uid()::text OR friend_id = auth.uid()::text);

-- ============ NOTIFICATIONS ============
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own notifications" ON notifications;
DROP POLICY IF EXISTS "Update own notifications" ON notifications;
DROP POLICY IF EXISTS "Delete own notifications" ON notifications;
DROP POLICY IF EXISTS "Notify others as yourself" ON notifications;

CREATE POLICY "Read own notifications" ON notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid()::text);
CREATE POLICY "Update own notifications" ON notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid()::text) WITH CHECK (user_id = auth.uid()::text);
CREATE POLICY "Delete own notifications" ON notifications FOR DELETE TO authenticated
  USING (user_id = auth.uid()::text);
CREATE POLICY "Notify others as yourself" ON notifications FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid()::text);

-- ============ SUBSCRIPTION (written only by the server / webhooks) ============
ALTER TABLE "Subscription" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own subscription" ON "Subscription";
CREATE POLICY "Read own subscription" ON "Subscription" FOR SELECT TO authenticated
  USING ("userId" = auth.uid()::text);

-- ============ LEGACY NEXTAUTH TABLES: lock completely ============
-- Unused by the app. RLS on with no policies = no client access.
-- Drop them once you've confirmed they're empty.
ALTER TABLE "Account" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VerificationToken" ENABLE ROW LEVEL SECURITY;

-- ============ USER: hide emails ============
-- Profiles stay visible to logged-in users (needed for search/friends),
-- but the email column is no longer selectable by clients. The app reads
-- your own email from the auth session instead.
REVOKE SELECT ON "User" FROM anon, authenticated;
GRANT SELECT (id, name, username, image, "homeCity", "homeCurrency", interests, role, "emailVerified")
  ON "User" TO authenticated;

-- Search by name/username (fuzzy) or by EXACT email, without exposing emails.
CREATE OR REPLACE FUNCTION public.search_users(q text)
RETURNS TABLE (id text, username text, name text, image text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.username, u.name, u.image
  FROM "User" u
  WHERE length(trim(q)) >= 2
    AND u.id <> auth.uid()::text
    AND (
      u.username ILIKE '%' || trim(q) || '%'
      OR u.name ILIKE '%' || trim(q) || '%'
      OR lower(u.email) = lower(trim(q))
    )
  ORDER BY (lower(u.username) = lower(trim(q))) DESC, u.username
  LIMIT 8;
$$;
REVOKE ALL ON FUNCTION public.search_users(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_users(text) TO authenticated;

-- ============ SIGNUP TRIGGER: keep the username ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  wanted text := nullif(trim(NEW.raw_user_meta_data->>'username'), '');
BEGIN
  IF wanted IS NULL OR EXISTS (SELECT 1 FROM "User" WHERE lower(username) = lower(wanted)) THEN
    wanted := 'user_' || substr(replace(NEW.id::text, '-', ''), 1, 8);
  END IF;

  INSERT INTO "User" (id, email, name, username, image, "homeCurrency", role)
  VALUES (
    NEW.id,
    NEW.email,
    coalesce(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    wanted,
    NEW.raw_user_meta_data->>'avatar_url',
    'INR',
    'USER'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

UPDATE "User"
SET username = 'user_' || substr(replace(id, '-', ''), 1, 8)
WHERE username IS NULL;

-- ============ INDEXES for the policy lookups ============
CREATE INDEX IF NOT EXISTS "TripMember_tripId_userId_idx" ON "TripMember"("tripId", "userId");
CREATE INDEX IF NOT EXISTS "TripMember_userId_idx" ON "TripMember"("userId");
CREATE INDEX IF NOT EXISTS "Trip_ownerId_idx" ON "Trip"("ownerId");
CREATE INDEX IF NOT EXISTS "Expense_tripId_idx" ON "Expense"("tripId");
CREATE INDEX IF NOT EXISTS "SplitShare_expenseId_idx" ON "SplitShare"("expenseId");
CREATE INDEX IF NOT EXISTS "ItineraryItem_tripId_idx" ON "ItineraryItem"("tripId");
CREATE INDEX IF NOT EXISTS "Poi_tripId_idx" ON "Poi"("tripId");
CREATE INDEX IF NOT EXISTS "CityStop_tripId_idx" ON "CityStop"("tripId");
CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS friends_user_id_idx ON friends(user_id);
CREATE INDEX IF NOT EXISTS friends_friend_id_idx ON friends(friend_id);
CREATE UNIQUE INDEX IF NOT EXISTS "Trip_publicId_key" ON "Trip"("publicId");
