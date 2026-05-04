-- Make status column nullable in attendance table
-- The UI uses morning_status and afternoon_status, so status is redundant
-- This allows records to be saved with just the morning/afternoon values

ALTER TABLE public.attendance
ALTER COLUMN status DROP NOT NULL;

-- Update the CHECK constraint to allow NULL
ALTER TABLE public.attendance
DROP CONSTRAINT IF EXISTS attendance_status_check;

ALTER TABLE public.attendance
ADD CONSTRAINT attendance_status_check 
CHECK (status IS NULL OR status IN ('present','absent','late','excused'));
