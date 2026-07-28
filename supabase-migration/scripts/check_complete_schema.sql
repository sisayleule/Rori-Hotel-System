-- Full students table schema
SELECT 
  column_name, 
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'students' 
ORDER BY ordinal_position;

-- Separator
SELECT '---SEPARATOR---' as separator;

-- Full messages table schema
SELECT 
  column_name, 
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns 
WHERE table_schema = 'public'
  AND table_name = 'messages' 
ORDER BY ordinal_position;
