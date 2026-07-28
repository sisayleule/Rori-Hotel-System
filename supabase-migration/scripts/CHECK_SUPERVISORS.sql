-- Check if supervisor users exist in the database

-- 1. Check all supervisor users
SELECT 
  id,
  full_name,
  email,
  role,
  created_at
FROM users
WHERE role LIKE 'supervisor_%'
ORDER BY role;

-- 2. Count supervisors by role
SELECT 
  role,
  COUNT(*) as count
FROM users
WHERE role LIKE 'supervisor_%'
GROUP BY role;

-- 3. Check if Housekeeping supervisor exists
SELECT 
  id,
  full_name,
  email,
  role
FROM users
WHERE role = 'supervisor_hk';
