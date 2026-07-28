-- ============================================================================
-- PHASE 2 STEP 1: ENABLE ROW LEVEL SECURITY (RLS)
-- ============================================================================
-- This file enables RLS on all 8 tables created in Phase 1.
-- 
-- IMPORTANT: With RLS enabled and NO policies yet, all tables become FULLY LOCKED.
-- No one can read or write ANY row until policies are explicitly added in subsequent files.
-- This is INTENTIONAL and SAFE because:
-- 1. No application is connected to Supabase yet (still using MongoDB in production)
-- 2. We will add policies in the next steps to grant appropriate access
-- 3. Starting from "deny all" is more secure than starting from "allow all"
-- 
-- After running this file, all 8 tables will have RLS enabled but zero policies,
-- which means all SELECT/INSERT/UPDATE/DELETE operations will be blocked until
-- policies are created in files 002_ through 009_.
-- ============================================================================

-- Enable RLS on users table
-- This table stores all user accounts (students, HR, supervisors, college managers)
-- After this command, no one can read or modify users until policies are added
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Enable RLS on students table
-- This table stores student internship applications and profiles
-- After this command, no one can read or modify students until policies are added
ALTER TABLE students ENABLE ROW LEVEL SECURITY;

-- Enable RLS on supervisor_scores table
-- This table stores supervisor scoring data with 4 sub-scores
-- After this command, no one can read or modify scores until policies are added
ALTER TABLE supervisor_scores ENABLE ROW LEVEL SECURITY;

-- Enable RLS on final_results table
-- This table stores final aggregated results and certificates
-- After this command, no one can read or modify results until policies are added
ALTER TABLE final_results ENABLE ROW LEVEL SECURITY;

-- Enable RLS on student_feedback table
-- This table stores student feedback submissions about departments
-- After this command, no one can read or modify feedback until policies are added
ALTER TABLE student_feedback ENABLE ROW LEVEL SECURITY;

-- Enable RLS on messages table
-- This table stores direct messages between students and HR
-- After this command, no one can read or modify messages until policies are added
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Enable RLS on notifications table
-- This table stores system notifications for users
-- After this command, no one can read or modify notifications until policies are added
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Enable RLS on journal_entries table
-- This table stores student daily journal entries
-- After this command, no one can read or modify journal entries until policies are added
ALTER TABLE journal_entries ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS ENABLED ON ALL 8 TABLES
-- Current state: All tables are FULLY LOCKED - zero access until policies added
-- Next steps: Create policies in files 002_ through 009_ to grant appropriate access
-- ============================================================================
