-- Add session_id to attendance table
-- This migration adds session tracking to attendance records so each academic session
-- has its own separate attendance tracking

-- Step 1: Add the session_id column (allowing NULL temporarily for existing records)
ALTER TABLE public.attendance 
  ADD COLUMN session_id UUID REFERENCES public.academic_sessions(id) ON DELETE CASCADE;

-- Step 2: Update the UNIQUE constraint to include session_id
-- First, drop the old UNIQUE constraint
ALTER TABLE public.attendance 
  DROP CONSTRAINT IF EXISTS attendance_student_id_class_id_date_key;

-- Add new UNIQUE constraint with session_id
ALTER TABLE public.attendance 
  ADD UNIQUE(student_id, class_id, date, session_id);

-- Step 3: Create index on session_id for better query performance
CREATE INDEX IF NOT EXISTS idx_attendance_session_id ON public.attendance(session_id);
CREATE INDEX IF NOT EXISTS idx_attendance_class_date ON public.attendance(class_id, date);
