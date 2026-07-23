-- ============================================================================
-- FIX FINAL_RESULTS SCHEMA - Align with actual requirements
-- ============================================================================
-- Phase 1 originally specified wrong column names matching MongoDB
-- This migration corrects to proper Postgres naming and removes redundant denormalization
-- ============================================================================

-- Step 1: Add new columns with correct names
ALTER TABLE final_results ADD COLUMN IF NOT EXISTS overall_score NUMERIC(5,2);
ALTER TABLE final_results ADD COLUMN IF NOT EXISTS best_department department_name;
ALTER TABLE final_results ADD COLUMN IF NOT EXISTS hr_general_feedback TEXT;
ALTER TABLE final_results ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE final_results ADD COLUMN IF NOT EXISTS certificate_url TEXT;

-- Step 2: Migrate existing data from old columns to new columns
UPDATE final_results SET overall_score = average_score WHERE overall_score IS NULL;
UPDATE final_results SET certificate_url = certificate_path WHERE certificate_url IS NULL;
UPDATE final_results SET is_published = certificate_generated WHERE is_published = false;

-- Step 3: Drop old columns (use CASCADE to drop dependent objects if any)
ALTER TABLE final_results DROP COLUMN IF EXISTS average_score CASCADE;
ALTER TABLE final_results DROP COLUMN IF EXISTS total_score CASCADE;
ALTER TABLE final_results DROP COLUMN IF EXISTS certificate_path CASCADE;
ALTER TABLE final_results DROP COLUMN IF EXISTS certificate_generated CASCADE;
-- Drop scores JSONB column - redundant denormalization of supervisor_scores table data
ALTER TABLE final_results DROP COLUMN IF EXISTS scores CASCADE;

-- Step 4: Make overall_score NOT NULL with default
ALTER TABLE final_results ALTER COLUMN overall_score SET NOT NULL;
ALTER TABLE final_results ALTER COLUMN overall_score SET DEFAULT 0;

-- Step 5: Add comments explaining the columns
COMMENT ON COLUMN final_results.overall_score IS 'Average of all 4 department supervisor scores (0-100)';
COMMENT ON COLUMN final_results.best_department IS 'Department where student scored highest';
COMMENT ON COLUMN final_results.hr_general_feedback IS 'General feedback text written by HR when publishing result';
COMMENT ON COLUMN final_results.is_published IS 'True when HR has published the result (makes it visible)';
COMMENT ON COLUMN final_results.certificate_url IS 'Cloudinary URL or file path for generated certificate PDF';

-- Verification query
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'final_results'
ORDER BY ordinal_position;
