-- Fix: id column must auto-generate UUID when not provided
ALTER TABLE users ALTER COLUMN id SET DEFAULT gen_random_uuid();

-- Delete all existing students to start fresh
DELETE FROM users WHERE role = 'student';
