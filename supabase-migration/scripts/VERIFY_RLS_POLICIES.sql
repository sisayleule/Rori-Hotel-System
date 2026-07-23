-- ============================================================================
-- RLS POLICIES VERIFICATION
-- Run this in Supabase SQL Editor to verify all policies are in place
-- ============================================================================

-- Query 1: Count policies per table
SELECT 
  tablename AS table_name,
  COUNT(*) AS policy_count,
  CASE 
    WHEN COUNT(*) > 0 THEN '✅ HAS POLICIES'
    ELSE '❌ NO POLICIES (LOCKED)'
  END AS status
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;

-- Expected result:
-- final_results      | 5
-- journal_entries    | 5
-- messages           | 3
-- notifications      | 4
-- student_feedback   | 3
-- students           | 9
-- supervisor_scores  | 5
-- users              | 6
-- TOTAL: 40 policies

-- Query 2: List all policies with operations
SELECT 
  tablename AS table_name,
  policyname AS policy_name,
  CASE cmd
    WHEN 'r' THEN 'SELECT'
    WHEN 'a' THEN 'INSERT'
    WHEN 'w' THEN 'UPDATE'
    WHEN 'd' THEN 'DELETE'
    WHEN '*' THEN 'ALL'
  END AS operation
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
