-- ============================================================================
-- FIX: Change journal_entries.department from enum to TEXT
-- ============================================================================
-- Original MongoDB Journal model used free-text String for department field
-- Phase 1 migration incorrectly changed it to enum department_name
-- This restores original behavior: department is optional free text
-- ============================================================================

-- Change department column from enum to TEXT
ALTER TABLE journal_entries 
  ALTER COLUMN department TYPE TEXT;

-- Update comment to reflect this is free text
COMMENT ON COLUMN journal_entries.department IS 'Free text field for department context. Originally String type in MongoDB, restored to TEXT to match original behavior.';

-- ============================================================================
-- END OF FIX
-- Department field is now TEXT (matching original MongoDB model)
-- No enum restriction - students can enter any text
-- ============================================================================
