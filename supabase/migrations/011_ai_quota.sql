-- Per-user AI generation log, used by generate-trip-plan for a daily quota.
-- Only the edge function (service role) touches it; RLS on with no policies
-- means clients can neither read nor write it.
CREATE TABLE IF NOT EXISTS public."AiGeneration" (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" text NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE,
  "tripId" text REFERENCES public."Trip"(id) ON DELETE SET NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "AiGeneration_userId_createdAt_idx"
  ON public."AiGeneration"("userId", "createdAt");
ALTER TABLE public."AiGeneration" ENABLE ROW LEVEL SECURITY;
