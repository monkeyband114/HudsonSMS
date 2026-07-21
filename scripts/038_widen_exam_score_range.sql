-- Basic 7 – Basic 9 and Unbasic 2 are assessed CA1 15 / CA2 15 / Exam 70.
-- The original student_scores CHECK constraints capped exam at 60, which
-- would reject any senior-class exam mark between 61 and 70.
--
-- The per-class maximum is enforced in the UI (lib/gradingScheme.ts); the
-- database keeps a widened sanity bound covering every scheme in use.

-- Drop the existing column CHECK constraints by name. Names are the
-- Postgres defaults for inline column checks; IF EXISTS keeps this
-- re-runnable on databases where they were already replaced.
ALTER TABLE public.student_scores DROP CONSTRAINT IF EXISTS student_scores_ca1_check;
ALTER TABLE public.student_scores DROP CONSTRAINT IF EXISTS student_scores_ca2_check;
ALTER TABLE public.student_scores DROP CONSTRAINT IF EXISTS student_scores_exam_check;

-- Catch any differently-named CHECK constraints on the same columns
-- (e.g. if the table was created by an older/edited migration).
DO $$
DECLARE
  con RECORD;
BEGIN
  FOR con IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'student_scores'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ~ '\m(ca1|ca2|exam)\M'
  LOOP
    EXECUTE format('ALTER TABLE public.student_scores DROP CONSTRAINT %I', con.conname);
  END LOOP;
END $$;

-- Re-add bounds wide enough for both schemes:
--   standard classes  CA 0-20, exam 0-60
--   Basic 7-9 / Unbasic 2  CA 0-15, exam 0-70
ALTER TABLE public.student_scores
  ADD CONSTRAINT student_scores_ca1_check  CHECK (ca1  >= 0 AND ca1  <= 20),
  ADD CONSTRAINT student_scores_ca2_check  CHECK (ca2  >= 0 AND ca2  <= 20),
  ADD CONSTRAINT student_scores_exam_check CHECK (exam >= 0 AND exam <= 70);
