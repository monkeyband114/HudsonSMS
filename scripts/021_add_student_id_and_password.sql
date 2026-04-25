-- Add password column to users table if it doesn't exist
ALTER TABLE users
ADD COLUMN IF NOT EXISTS password TEXT;

-- Add student_id column if it doesn't exist and make it unique
ALTER TABLE users
ADD COLUMN IF NOT EXISTS student_id TEXT UNIQUE;
