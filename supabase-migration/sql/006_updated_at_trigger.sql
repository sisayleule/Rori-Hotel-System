-- ============================================================================
-- PHASE 1 STEP 6: UPDATED_AT TRIGGER
-- ============================================================================
-- This file creates a reusable trigger function that automatically updates
-- the updated_at timestamp column whenever a row is modified.
-- This replaces Mongoose's automatic updatedAt timestamp behavior.
-- 
-- The trigger is attached to specific tables that need auto-updating:
-- - users
-- - students
-- - supervisor_scores
-- - final_results
-- 
-- NOT attached to:
-- - student_feedback (has updated_at but doesn't auto-update in original)
-- - messages (has updated_at but doesn't auto-update in original)
-- - notifications (no updated_at field at all)
-- - journal_entries (has updated_at but doesn't auto-update in original)
-- 
-- This matches the original Mongoose behavior exactly.
-- ============================================================================

-- ============================================================================
-- TRIGGER FUNCTION: set_updated_at()
-- Reusable function that sets updated_at to current timestamp on UPDATE
-- ============================================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  -- Set updated_at column to current timestamp
  -- This fires automatically before any UPDATE operation on attached tables
  NEW.updated_at := NOW();
  
  -- Return the modified NEW row with updated timestamp
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add function comment explaining its purpose and usage
COMMENT ON FUNCTION set_updated_at() IS 'Reusable trigger function that automatically sets updated_at to current timestamp on UPDATE. Replaces Mongoose automatic updatedAt behavior. Attach to tables that need auto-updating timestamps.';

-- ============================================================================
-- ATTACH TRIGGER TO: users table
-- Matches Mongoose timestamps: true behavior in User model
-- ============================================================================

CREATE TRIGGER trigger_users_updated_at
  BEFORE UPDATE ON users              -- Fire before any UPDATE on users table
  FOR EACH ROW                        -- Execute once per updated row
  EXECUTE FUNCTION set_updated_at();  -- Call the reusable function

-- ============================================================================
-- ATTACH TRIGGER TO: students table
-- Matches Mongoose timestamps: true behavior in Student model
-- ============================================================================

CREATE TRIGGER trigger_students_updated_at
  BEFORE UPDATE ON students           -- Fire before any UPDATE on students table
  FOR EACH ROW                        -- Execute once per updated row
  EXECUTE FUNCTION set_updated_at();  -- Call the reusable function

-- ============================================================================
-- ATTACH TRIGGER TO: supervisor_scores table
-- Matches Mongoose timestamps: true behavior in SupervisorScore model
-- ============================================================================

CREATE TRIGGER trigger_supervisor_scores_updated_at
  BEFORE UPDATE ON supervisor_scores  -- Fire before any UPDATE on supervisor_scores table
  FOR EACH ROW                        -- Execute once per updated row
  EXECUTE FUNCTION set_updated_at();  -- Call the reusable function

-- ============================================================================
-- ATTACH TRIGGER TO: final_results table
-- Matches Mongoose timestamps: true behavior in FinalResult model
-- ============================================================================

CREATE TRIGGER trigger_final_results_updated_at
  BEFORE UPDATE ON final_results      -- Fire before any UPDATE on final_results table
  FOR EACH ROW                        -- Execute once per updated row
  EXECUTE FUNCTION set_updated_at();  -- Call the reusable function

-- ============================================================================
-- NOT ATTACHED TO: student_feedback
-- Reason: Original MongoDB model has updated_at but doesn't auto-update it
-- The field exists but isn't maintained automatically in the original code
-- ============================================================================

-- ============================================================================
-- NOT ATTACHED TO: messages
-- Reason: Original MongoDB model has updated_at but doesn't auto-update it
-- Messages are immutable after creation - no updates expected
-- ============================================================================

-- ============================================================================
-- NOT ATTACHED TO: notifications
-- Reason: Notifications table has NO updated_at field at all
-- Notifications are immutable once created
-- ============================================================================

-- ============================================================================
-- NOT ATTACHED TO: journal_entries
-- Reason: Original MongoDB model has updated_at but doesn't auto-update it
-- Journal entries can be edited but timestamp isn't automatically maintained
-- ============================================================================

-- ============================================================================
-- END OF FILE
-- Auto-updating updated_at triggers created and attached successfully
-- Behavior matches original Mongoose timestamps configuration exactly:
-- - 4 tables auto-update: users, students, supervisor_scores, final_results
-- - 4 tables don't auto-update: student_feedback, messages, notifications, journal_entries
-- Ready for data migration in Phase 3
-- ============================================================================
