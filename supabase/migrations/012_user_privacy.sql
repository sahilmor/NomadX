-- Stop leaking every user's email to every logged-in user.
-- The old "Authenticated users can view profiles USING (true)" policy exposed
-- the whole User row. RLS can't hide columns, so restrict column privileges:
-- clients can read profile fields of anyone (needed for members/friends UI)
-- but never email; they can only write their own profile fields (not
-- email/role, which come from auth via handle_new_user).

REVOKE ALL ON public."User" FROM anon, authenticated;

GRANT SELECT (id, username, name, image, "homeCity", "homeCurrency", interests, role)
  ON public."User" TO authenticated;
GRANT INSERT (id, username, name, image, "homeCity", "homeCurrency", interests)
  ON public."User" TO authenticated;
GRANT UPDATE (username, name, image, "homeCity", "homeCurrency", interests)
  ON public."User" TO authenticated;

-- User search without exposing emails: partial match on username/name,
-- exact (case-insensitive) match on email so people can be found by address
-- without letting anyone enumerate addresses.
CREATE OR REPLACE FUNCTION public.search_users(q text)
RETURNS TABLE (id text, username text, name text, image text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT u.id, u.username, u.name, u.image
  FROM public."User" u
  WHERE auth.uid() IS NOT NULL
    AND u.id <> auth.uid()::text
    AND length(trim(q)) >= 2
    AND (
      u.username ILIKE '%' || replace(replace(q, '%', '\%'), '_', '\_') || '%'
      OR u.name ILIKE '%' || replace(replace(q, '%', '\%'), '_', '\_') || '%'
      OR lower(u.email) = lower(trim(q))
    )
  LIMIT 8;
$$;

REVOKE ALL ON FUNCTION public.search_users(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_users(text) TO authenticated;
