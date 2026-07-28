-- Check actual final_results schema in live Supabase database
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'final_results'
ORDER BY ordinal_position;
