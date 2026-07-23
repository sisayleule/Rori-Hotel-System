-- ============================================================================
-- VERIFICATION QUERIES FOR PHASE 1
-- ============================================================================
-- Run these queries AFTER executing all 6 schema files (001_ through 006_)
-- to verify everything was created correctly
-- ============================================================================

-- Query 1: List all tables created
-- Expected: 8 tables (users, students, supervisor_scores, final_results, student_feedback, messages, notifications, journal_entries)
SELECT 
  table_name,
  table_type
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- Query 2: List all enum types created
-- Expected: 6 enums (user_role, student_status, department_name, feedback_type, notification_type, journal_mood)
SELECT 
  t.typname AS enum_name,
  string_agg(e.enumlabel, ', ' ORDER BY e.enumsortorder) AS enum_values
FROM pg_type t
JOIN pg_enum e ON t.oid = e.enumtypid
WHERE t.typname IN ('user_role', 'student_status', 'department_name', 'feedback_type', 'notification_type', 'journal_mood')
GROUP BY t.typname
ORDER BY t.typname;

-- Query 3: Show columns for users table
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'users'
ORDER BY ordinal_position;

-- Query 4: Show columns for students table
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'students'
ORDER BY ordinal_position;

-- Query 5: Show columns for supervisor_scores table
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'supervisor_scores'
ORDER BY ordinal_position;

-- Query 6: Show columns for final_results table
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'final_results'
ORDER BY ordinal_position;

-- Query 7: Show columns for student_feedback table
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'student_feedback'
ORDER BY ordinal_position;

-- Query 8: Show columns for messages table
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'messages'
ORDER BY ordinal_position;

-- Query 9: Show columns for notifications table
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'notifications'
ORDER BY ordinal_position;

-- Query 10: Show columns for journal_entries table
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'journal_entries'
ORDER BY ordinal_position;

-- ============================================================================
-- TEST QUERIES FOR PHASE 1 VERIFICATION
-- ============================================================================

-- Test 1: Verify supervisor_scores score auto-calculation trigger
-- Insert a row with 4 sub-scores and check if score is auto-calculated to 85.0
-- technical_skills=80, communication=90, teamwork=70, professionalism=100
-- Expected score: (80+90+70+100)/4 = 85.0

-- First, create a test user and student (required for foreign keys)
INSERT INTO users (id, full_name, email, password_hash, role)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Test Supervisor',
  'test.supervisor@test.com',
  'test_hash',
  'supervisor_fo'
);

INSERT INTO users (id, full_name, email, password_hash, role)
VALUES (
  '00000000-0000-0000-0000-000000000002',
  'Test Student',
  'test.student@test.com',
  'test_hash',
  'student'
);

INSERT INTO students (id, user_id)
VALUES (
  '00000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000002'
);

-- Insert supervisor score with 4 sub-scores
INSERT INTO supervisor_scores (
  student_id,
  supervisor_id,
  department,
  technical_skills,
  communication,
  teamwork,
  professionalism
) VALUES (
  '00000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000001',
  'Front Office',
  80,
  90,
  70,
  100
);

-- Query the inserted score to verify auto-calculated score = 85.0
SELECT 
  technical_skills,
  communication,
  teamwork,
  professionalism,
  score,
  CASE 
    WHEN score = 85.0 THEN '✅ PASS: Score correctly calculated as 85.0'
    ELSE '❌ FAIL: Score is ' || score || ', expected 85.0'
  END AS test_result
FROM supervisor_scores
WHERE student_id = '00000000-0000-0000-0000-000000000003';

-- Test 2: Verify updated_at trigger on users table
-- Update a user and check if updated_at changes

-- Record original updated_at
SELECT 
  full_name,
  updated_at AS original_updated_at
FROM users
WHERE id = '00000000-0000-0000-0000-000000000001';

-- Wait a moment, then update the user
-- Note: In SQL Editor, you may need to run these in separate executions
SELECT pg_sleep(1);

UPDATE users
SET full_name = 'Test Supervisor Updated'
WHERE id = '00000000-0000-0000-0000-000000000001';

-- Check if updated_at changed
SELECT 
  full_name,
  updated_at AS new_updated_at,
  CASE 
    WHEN updated_at > created_at THEN '✅ PASS: updated_at was automatically updated'
    ELSE '❌ FAIL: updated_at was not updated'
  END AS test_result
FROM users
WHERE id = '00000000-0000-0000-0000-000000000001';

-- Clean up test data
DELETE FROM supervisor_scores WHERE student_id = '00000000-0000-0000-0000-000000000003';
DELETE FROM students WHERE id = '00000000-0000-0000-0000-000000000003';
DELETE FROM users WHERE id IN ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002');

-- ============================================================================
-- VERIFICATION COMPLETE
-- Check that:
-- 1. All 8 tables exist
-- 2. All 6 enums exist with correct values
-- 3. All columns match the schema definitions
-- 4. Score auto-calculation works (85.0 test passed)
-- 5. updated_at trigger works (timestamp updated on user update)
-- ============================================================================
