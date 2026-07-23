-- ============================================================================
-- CHECK STUDENT_FEEDBACK COLUMN DEFINITION
-- ============================================================================
-- Query to see exact column definition for target_department field

SELECT 
  column_name,
  data_type,
  udt_name,  -- Shows enum type name if applicable
  is_nullable,
  column_default,
  character_maximum_length
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'student_feedback'
ORDER BY ordinal_position;

-- Also check if department_name enum exists and its values
SELECT 
  t.typname AS enum_name,
  e.enumlabel AS enum_value
FROM pg_type t
JOIN pg_enum e ON t.oid = e.enumtypid
WHERE t.typname = 'department_name'
ORDER BY e.enumsortorder;
