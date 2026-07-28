-- Check if HR users exist in the database
SELECT 
  id,
  email,
  role,
  full_name
FROM users
WHERE role = 'hr';
