-- Invite by link: the owner shares /join/<code>; anyone signed in who opens
-- it joins the trip as an EDITOR (so they can plan and log expenses).
--
-- Codes live in their own table with RLS on and no policies, so the only way
-- to read or use one is through the functions below. Members can't fish the
-- code out of the Trip row.

-- One membership per person per trip (also makes joining race-safe).
CREATE UNIQUE INDEX IF NOT EXISTS "TripMember_tripId_userId_key"
  ON public."TripMember" ("tripId", "userId");

CREATE TABLE public."TripInvite" (
  "tripId"    text PRIMARY KEY REFERENCES public."Trip"(id) ON DELETE CASCADE,
  code        text NOT NULL UNIQUE,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public."TripInvite" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."TripInvite" FROM anon, authenticated;

-- Owner only. reset => old link stops working.
CREATE OR REPLACE FUNCTION public.trip_invite_code(t text, reset boolean DEFAULT false)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE c text;
BEGIN
  IF public.trip_role(t) IS DISTINCT FROM 'OWNER' THEN
    RAISE EXCEPTION 'Only the trip owner can share an invite link' USING ERRCODE = '42501';
  END IF;
  IF reset THEN
    DELETE FROM "TripInvite" WHERE "tripId" = t;
  END IF;
  INSERT INTO "TripInvite" ("tripId", code)
  VALUES (t, replace(gen_random_uuid()::text, '-', ''))
  ON CONFLICT ("tripId") DO NOTHING;
  SELECT code INTO c FROM "TripInvite" WHERE "tripId" = t;
  RETURN c;
END;
$$;

-- What the join page shows before the user commits. Signed-in users only.
CREATE OR REPLACE FUNCTION public.trip_invite_preview(c text)
RETURNS TABLE (trip_id text, title text, start_date timestamp, end_date timestamp,
               owner_name text, member_count int, is_member boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT t.id, t.title, t."startDate", t."endDate",
         coalesce(u.name, u.username),
         1 + (SELECT count(*)::int FROM "TripMember" m WHERE m."tripId" = t.id AND m."userId" <> t."ownerId"),
         public.trip_role(t.id) IS NOT NULL
  FROM "TripInvite" i
  JOIN "Trip" t ON t.id = i."tripId"
  LEFT JOIN "User" u ON u.id = t."ownerId"
  WHERE i.code = c AND auth.uid() IS NOT NULL;
$$;

-- Join with a code; returns the trip id. Already a member => no-op.
CREATE OR REPLACE FUNCTION public.join_trip(c text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE t text; me text := auth.uid()::text;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Sign in to join this trip' USING ERRCODE = '42501';
  END IF;
  SELECT "tripId" INTO t FROM "TripInvite" WHERE code = c;
  IF t IS NULL THEN
    RAISE EXCEPTION 'This invite link is invalid or has been reset' USING ERRCODE = 'P0002';
  END IF;
  IF public.trip_role(t) IS NULL THEN
    INSERT INTO "TripMember" (id, "tripId", "userId", role, status)
    VALUES (gen_random_uuid()::text, t, me, 'EDITOR', 'ACTIVE')
    ON CONFLICT ("tripId", "userId") DO NOTHING;
    -- Headcount covers at least everyone with an account on the trip.
    UPDATE "Trip" SET "totalTravelers" = greatest("totalTravelers",
      1 + (SELECT count(*) FROM "TripMember" m WHERE m."tripId" = t AND m."userId" <> "Trip"."ownerId"))
    WHERE id = t;
  END IF;
  RETURN t;
END;
$$;

REVOKE ALL ON FUNCTION public.trip_invite_code(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.trip_invite_preview(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_trip(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trip_invite_code(text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.trip_invite_preview(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_trip(text) TO authenticated;
