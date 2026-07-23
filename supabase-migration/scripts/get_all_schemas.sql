-- Get complete schema for ALL 8 tables
-- Run this in Supabase SQL Editor and paste full results

-- 1. USERS
SELECT 'USERS' as table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'users' 
ORDER BY ordinal_position;

-- 2. STUDENTS
SELECT 'STUDENTS' as table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'students' 
ORDER BY ordinal_position;

-- 3. SUPERVISOR_SCORES
SELECT 'SUPERVISOR_SCORES' as table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'supervisor_scores' 
ORDER BY ordinal_position;

-- 4. FINAL_RESULTS
SELECT 'FINAL_RESULTS' as table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'final_results' 
ORDER BY ordinal_position;

-- 5. STUDENT_FEEDBACK
SELECT 'STUDENT_FEEDBACK' as table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'student_feedback' 
ORDER BY ordinal_position;

-- 6. MESSAGES
SELECT 'MESSAGES' as table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'messages' 
ORDER BY ordinal_position;

-- 7. NOTIFICATIONS
SELECT 'NOTIFICATIONS' as table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'notifications' 
ORDER BY ordinal_position;

-- 8. JOURNAL_ENTRIES
SELECT 'JOURNAL_ENTRIES' as table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'journal_entries' 
ORDER BY ordinal_position;
