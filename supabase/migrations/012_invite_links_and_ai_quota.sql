-- 012: Growth loop + cost control
--
-- 1. Invite links: every trip gets a secret inviteCode. Anyone who opens
--    /join/<code> sees a preview, signs up / logs in, and joins as EDITOR.
--    Friends no longer need to be "found" in search first, which is the
--    main way a group-trip product spreads.
-- 2. AI usage log: every plan generation is recorded so the edge function
--    can enforce a free-tier quota (Gemini calls cost money).

-- ============ INVITE LINKS ============
-- (new enum value is only referenced inside a plpgsql body below, which is
-- resolved at call time, so adding it in the same transaction is safe)
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'TRIP_JOINED';

ALTER TABLE "Trip" ADD COLUMN IF NOT EXISTS "inviteCode" text;
UPDATE "Trip" SET "inviteCode" = substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
WHERE "inviteCode" IS NULL;
ALTER TABLE "Trip" ALTER COLUMN "inviteCode"
  SET DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
CREATE UNIQUE INDEX IF NOT EXISTS "Trip_inviteCode_key" ON "Trip"("inviteCode");

-- Preview for the join page. Works logged-out so the invitee sees what they
-- are joining before signing up. Returns nothing for an unknown code.
CREATE OR REPLACE FUNCTION public.get_trip_invite(p_code text)
RETURNS TABLE (
  trip_id text, title text, start_date timestamp, end_date timestamp,
  owner_name text, member_count integer, already_member boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    t.id, t.title, t."startDate", t."endDate",
    coalesce(u.name, u.username),
    (SELECT count(*)::int FROM "TripMember" m WHERE m."tripId" = t.id) + 1,
    auth.uid() IS NOT NULL AND public.is_trip_member(t.id)
  FROM "Trip" t
  LEFT JOIN "User" u ON u.id = t."ownerId"
  WHERE t."inviteCode" = p_code AND length(p_code) >= 8;
$$;
REVOKE ALL ON FUNCTION public.get_trip_invite(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_trip_invite(text) TO anon, authenticated;
-- is_trip_member is called inside it for anon too (returns false there)
GRANT EXECUTE ON FUNCTION public.is_trip_member(text), public.is_trip_owner(text) TO anon;

-- Join by code. Idempotent: joining twice is a no-op.
CREATE OR REPLACE FUNCTION public.join_trip_by_code(p_code text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_trip "Trip"%ROWTYPE;
  v_uid text := auth.uid()::text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Log in to join a trip' USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_trip FROM "Trip" WHERE "inviteCode" = p_code AND length(p_code) >= 8;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This invite link is invalid or was reset' USING ERRCODE = 'P0002';
  END IF;

  IF v_trip."ownerId" <> v_uid AND NOT EXISTS (
    SELECT 1 FROM "TripMember" WHERE "tripId" = v_trip.id AND "userId" = v_uid
  ) THEN
    INSERT INTO "TripMember" ("tripId", "userId", role, status)
    VALUES (v_trip.id, v_uid, 'EDITOR', 'ACCEPTED');

    -- Headcount drives every per-person cost; keep it at least the member count.
    UPDATE "Trip"
    SET "totalTravelers" = greatest(
      "totalTravelers",
      (SELECT count(*)::int FROM "TripMember" WHERE "tripId" = v_trip.id) + 1
    )
    WHERE id = v_trip.id;

    INSERT INTO notifications (user_id, actor_id, type, related_entity_id, is_read)
    VALUES (v_trip."ownerId", v_uid, 'TRIP_JOINED', v_trip.id, false);
  END IF;

  RETURN v_trip.id;
END;
$$;
REVOKE ALL ON FUNCTION public.join_trip_by_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_trip_by_code(text) TO authenticated;

-- Owner can invalidate the old link.
CREATE OR REPLACE FUNCTION public.reset_trip_invite_code(p_trip_id text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_code text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
BEGIN
  IF NOT public.is_trip_owner(p_trip_id) THEN
    RAISE EXCEPTION 'Only the trip owner can reset the invite link';
  END IF;
  UPDATE "Trip" SET "inviteCode" = v_code WHERE id = p_trip_id;
  RETURN v_code;
END;
$$;
REVOKE ALL ON FUNCTION public.reset_trip_invite_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_trip_invite_code(text) TO authenticated;

-- ============ AI USAGE / QUOTA ============
CREATE TABLE IF NOT EXISTS public."AiGeneration" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" text NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "tripId" text REFERENCES "Trip"(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'STARTED',  -- STARTED | SUCCEEDED | FAILED
  model text,
  "durationMs" integer,
  error text,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "AiGeneration_userId_createdAt_idx"
  ON "AiGeneration"("userId", "createdAt" DESC);

ALTER TABLE "AiGeneration" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read own AI usage" ON "AiGeneration";
CREATE POLICY "Read own AI usage" ON "AiGeneration" FOR SELECT TO authenticated
  USING ("userId" = auth.uid()::text);
-- writes only via the edge function (service role)
