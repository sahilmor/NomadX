-- Link previews (WhatsApp, Telegram, ...) for /join/<code>. Crawlers aren't
-- signed in, so this is callable by anon. It returns only what the person
-- holding the link would see on the join page anyway: no ids, no members'
-- names, no money.
CREATE OR REPLACE FUNCTION public.trip_invite_card(c text)
RETURNS TABLE (title text, start_date timestamp, end_date timestamp,
               owner_name text, member_count int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT t.title, t."startDate", t."endDate",
         coalesce(u.name, u.username),
         1 + (SELECT count(*)::int FROM "TripMember" m WHERE m."tripId" = t.id AND m."userId" <> t."ownerId")
  FROM "TripInvite" i
  JOIN "Trip" t ON t.id = i."tripId"
  LEFT JOIN "User" u ON u.id = t."ownerId"
  WHERE i.code = c;
$$;
REVOKE ALL ON FUNCTION public.trip_invite_card(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trip_invite_card(text) TO anon, authenticated;
