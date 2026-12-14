-- Account self-service required by India's DPDP Act 2023: download my data
-- and delete my account. Both act only on the caller (auth.uid()).

CREATE OR REPLACE FUNCTION public.export_my_data()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH me AS (SELECT auth.uid()::text AS id),
  my_trips AS (
    SELECT t.* FROM "Trip" t, me
    WHERE t."ownerId" = me.id
       OR EXISTS (SELECT 1 FROM "TripMember" m WHERE m."tripId" = t.id AND m."userId" = me.id)
  )
  SELECT jsonb_build_object(
    'exportedAt', now(),
    'profile', (SELECT to_jsonb(u) FROM "User" u, me WHERE u.id = me.id),
    'trips', COALESCE((SELECT jsonb_agg(to_jsonb(t) || jsonb_build_object(
        'itinerary', (SELECT jsonb_agg(to_jsonb(i) ORDER BY i."startTime") FROM "ItineraryItem" i WHERE i."tripId" = t.id),
        'cityStops', (SELECT jsonb_agg(to_jsonb(c) ORDER BY c."order") FROM "CityStop" c WHERE c."tripId" = t.id)
      )) FROM my_trips t), '[]'::jsonb),
    'expensesPaid', COALESCE((SELECT jsonb_agg(to_jsonb(e)) FROM "Expense" e, me WHERE e."payerId" = me.id), '[]'::jsonb),
    'splitShares', COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM "SplitShare" s, me WHERE s."userId" = me.id), '[]'::jsonb),
    'friends', COALESCE((SELECT jsonb_agg(to_jsonb(f)) FROM friends f, me WHERE me.id IN (f.user_id, f.friend_id)), '[]'::jsonb)
  )
  WHERE auth.uid() IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me text := auth.uid()::text;
  t record;
  heir text;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  -- Trips I own: hand to another member (editors first) so friends keep
  -- their plan and expenses; delete the trip if I'm alone in it.
  FOR t IN SELECT id FROM "Trip" WHERE "ownerId" = me LOOP
    SELECT "userId" INTO heir FROM "TripMember"
    WHERE "tripId" = t.id AND "userId" <> me
    ORDER BY (role = 'EDITOR') DESC, (status = 'ACTIVE') DESC, id
    LIMIT 1;
    IF heir IS NULL THEN
      DELETE FROM "Trip" WHERE id = t.id;
    ELSE
      UPDATE "Trip" SET "ownerId" = heir WHERE id = t.id;
      DELETE FROM "TripMember" WHERE "tripId" = t.id AND "userId" = heir;
    END IF;
  END LOOP;

  DELETE FROM "TripMember" WHERE "userId" = me;
  DELETE FROM friends WHERE me IN (user_id, friend_id);
  DELETE FROM notifications WHERE user_id = me;
  UPDATE notifications SET actor_id = NULL WHERE actor_id = me;
  DELETE FROM "Subscription" WHERE "userId" = me;
  DELETE FROM "AiGeneration" WHERE "userId" = me;

  -- Expenses and split shares in other people's trips stay so the group's
  -- balances still add up; they now point at an anonymous placeholder.
  UPDATE "User"
  SET email = NULL, "emailVerified" = NULL, name = 'Deleted user', username = NULL,
      image = NULL, "homeCity" = NULL, interests = NULL
  WHERE id = me;

  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.export_my_data() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.export_my_data() TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
