-- handle_new_user is a SECURITY DEFINER trigger function on auth.users.
-- Pin its search_path so it can't be hijacked by objects in another schema,
-- and stop exposing it as /rest/v1/rpc/handle_new_user. Triggers don't need
-- the EXECUTE privilege to fire, so signups are unaffected.
ALTER FUNCTION public.handle_new_user() SET search_path = public;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
