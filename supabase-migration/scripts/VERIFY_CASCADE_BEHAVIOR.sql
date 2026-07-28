-- ============================================================================
-- VERIFY CASCADE BEHAVIOR - Show actual foreign key delete behavior
-- ============================================================================
-- Run this in Supabase SQL Editor to see REAL cascade behavior
-- confdeltype: 'c' = CASCADE, 'r' = RESTRICT, 'a' = NO ACTION, 'n' = SET NULL
-- ============================================================================

SELECT 
  conname AS constraint_name,
  conrelid::regclass AS table_name,
  confrelid::regclass AS references_table,
  CASE confdeltype
    WHEN 'c' THEN 'CASCADE'
    WHEN 'r' THEN 'RESTRICT'
    WHEN 'a' THEN 'NO ACTION'
    WHEN 'n' THEN 'SET NULL'
    ELSE CONCAT('UNKNOWN (', confdeltype, ')')
  END AS on_delete_behavior
FROM pg_constraint
WHERE contype = 'f' 
  AND connamespace = 'public'::regnamespace
ORDER BY table_name, constraint_name;
