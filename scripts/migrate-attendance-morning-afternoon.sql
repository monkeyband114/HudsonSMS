-- Migration: Add morning and afternoon status columns to attendance table
-- This replaces the single 'status' column with separate morning and afternoon tracking

-- Add new columns for morning and afternoon attendance
ALTER TABLE attendance 
ADD COLUMN IF NOT EXISTS morning_status text DEFAULT NULL,
ADD COLUMN IF NOT EXISTS afternoon_status text DEFAULT NULL;

-- Migrate existing data: copy current status to both morning and afternoon
UPDATE attendance 
SET morning_status = status, 
    afternoon_status = status 
WHERE morning_status IS NULL AND afternoon_status IS NULL AND status IS NOT NULL;

-- Add check constraints for valid status values
ALTER TABLE attendance 
DROP CONSTRAINT IF EXISTS attendance_morning_status_check;

ALTER TABLE attendance 
ADD CONSTRAINT attendance_morning_status_check 
CHECK (morning_status IS NULL OR morning_status IN ('present', 'absent'));

ALTER TABLE attendance 
DROP CONSTRAINT IF EXISTS attendance_afternoon_status_check;

ALTER TABLE attendance 
ADD CONSTRAINT attendance_afternoon_status_check 
CHECK (afternoon_status IS NULL OR afternoon_status IN ('present', 'absent'));

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_attendance_date_class ON attendance(date, class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance(student_id, date);
