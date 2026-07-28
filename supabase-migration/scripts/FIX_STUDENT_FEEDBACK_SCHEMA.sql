-- ============================================================================
-- FIX: Allow NULL in student_feedback.target_department
-- ============================================================================
-- This corrects an undocumented deviation from the original MongoDB schema
-- Original MongoDB: targetDepartment was optional (nullable)
-- Phase 1 SQL: Made it NOT NULL (overly restrictive)
-- Fix: Restore nullability to match original schema
-- ============================================================================

-- Remove NOT NULL constraint from target_department column
ALTER TABLE student_feedback 
ALTER COLUMN target_department DROP NOT NULL;

-- Verify the change
SELECT 
  column_name,
  data_type,
  udt_name,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'student_feedback'
  AND column_name = 'target_department';

-- Expected result: is_nullable should now be 'YES'

-- ============================================================================
-- IMPORTANT: Run this in Supabase SQL Editor BEFORE re-running migration
-- ============================================================================
