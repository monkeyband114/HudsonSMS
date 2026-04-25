-- Add is_approved to student_scores (individual score-level approval)
ALTER TABLE student_scores
ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT FALSE;

ALTER TABLE student_scores
ADD COLUMN IF NOT EXISTS head_teacher_remark TEXT;

-- Ensure primary_report_cards approval columns exist (they should already)
ALTER TABLE primary_report_cards
ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT FALSE;

-- Update status 'approved' rows to also set is_approved = true (sync)
UPDATE primary_report_cards
SET is_approved = TRUE
WHERE status = 'approved';

-- Admin full access already covered by existing RLS policies
