-- Rename teacher_signature_url to signature_url to match application code
ALTER TABLE primary_report_cards
  RENAME COLUMN teacher_signature_url TO signature_url;
