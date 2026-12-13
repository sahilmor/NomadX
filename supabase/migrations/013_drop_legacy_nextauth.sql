-- Legacy NextAuth tables from the pre-Supabase-Auth version. Supabase Auth
-- (auth.users) replaced them; nothing in the app reads or writes them.
DROP TABLE IF EXISTS public."Account";
DROP TABLE IF EXISTS public."Session";
DROP TABLE IF EXISTS public."VerificationToken";
