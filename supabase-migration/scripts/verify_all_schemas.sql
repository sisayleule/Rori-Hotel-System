-- Verify all table schemas for Phase 4 audit
-- Check users, students, and final_results columns

-- USERS TABLE
SELECT 'USERS TABLE' as table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'users'
ORDER BY ordinal_position;

-- STUDENTS TABLE  
SELECT 'STUDENTS TABLE' as table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'students'
ORDER BY ordinal_position;

-- FINAL_RESULTS TABLE
SELECT 'FINAL_RESULTS TABLE' as table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'final_results'
ORDER BY ordinal_position;
