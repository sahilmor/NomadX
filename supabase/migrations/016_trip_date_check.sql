-- A trip can't end before it starts. The trip form now blocks this too; the
-- constraint covers every other write path.
-- Fix any existing backwards trip before applying, or this fails.
ALTER TABLE public."Trip"
  ADD CONSTRAINT trip_dates_ordered CHECK ("endDate" >= "startDate");
