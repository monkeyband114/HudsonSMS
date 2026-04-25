-- Add gender field to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender text;

-- Add constraint to ensure gender is either 'male' or 'female'
ALTER TABLE users ADD CONSTRAINT gender_check CHECK (gender IS NULL OR gender IN ('male', 'female'));
