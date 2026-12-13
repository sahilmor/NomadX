-- Sign-up sends the chosen username in user metadata, but this trigger only
-- copied the name, and the app's own "create profile" step skips existing
-- rows, so new accounts ended up with no username (found with the demo
-- account on 2026-12-13). Google sign-ins have no username: give them a
-- placeholder they can change in Settings.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public."User" (id, email, name, username, "homeCurrency", role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'username'), ''),
             'user_' || left(replace(NEW.id::text, '-', ''), 8)),
    'INR',
    'USER'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- Backfill accounts created while this was broken.
UPDATE public."User" u
SET username = COALESCE(NULLIF(trim(a.raw_user_meta_data->>'username'), ''),
                        'user_' || left(replace(a.id::text, '-', ''), 8))
FROM auth.users a
WHERE a.id::text = u.id AND u.username IS NULL;
