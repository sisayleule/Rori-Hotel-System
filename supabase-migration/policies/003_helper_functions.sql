-- ============================================================================
-- PHASE 2 STEP 3: HELPER FUNCTIONS FOR RLS POLICIES
-- ============================================================================
-- This file creates reusable helper functions used by RLS policies.
-- These functions avoid repeating the same subqueries in every policy.
-- ============================================================================

-- ============================================================================
-- FUNCTION: current_user_role()
-- Returns the role of the currently authenticated user
-- ============================================================================
-- This function replaces the Express middleware pattern: requireRole('hr', 'student')
-- 
-- How it works:
-- 1. Gets the current authenticated user's UUID via auth.uid()
-- 2. Looks up that user in public.users table
-- 3. Returns their role enum value (student, hr, supervisor_fo, etc.)
-- 4. Returns NULL if no user found (not authenticated or user doesn't exist)
-- 
-- Used in RLS policies to check: current_user_role() = 'hr'
-- This is more readable than repeating: (SELECT role FROM users WHERE id = auth.uid())
-- 
-- Security: This function uses SECURITY DEFINER which means it runs with the
-- privileges of the function owner (postgres/service role), allowing it to
-- read from public.users even when RLS is enabled. This is safe because it
-- only returns the role of the CURRENT authenticated user (auth.uid()).
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS user_role -- Returns the user_role enum type created in Phase 1
LANGUAGE sql -- Function written in SQL (simple SELECT query)
SECURITY DEFINER -- Run with elevated privileges to bypass RLS on users table
STABLE -- Result doesn't change within a single query (user's role is stable)
AS $$
  -- Select the role from public.users for the currently authenticated user
  SELECT role 
  FROM public.users 
  WHERE id = auth.uid() -- auth.uid() returns current user's UUID from Supabase Auth
  LIMIT 1; -- Only one row should match, but LIMIT 1 for safety
$$;

-- Add function comment explaining its purpose and usage in policies
COMMENT ON FUNCTION current_user_role() IS 'Returns the role enum of the currently authenticated user. Used in RLS policies to check user permissions. Replaces Express requireRole() middleware pattern.';

-- ============================================================================
-- FUNCTION: current_user_college_name()
-- Returns the college name of the currently authenticated college manager
-- ============================================================================
-- This function is specifically for college manager policies.
-- 
-- How it works:
-- 1. Gets the current authenticated user's UUID via auth.uid()
-- 2. Looks up that user in public.users table
-- 3. Returns their college_name field value
-- 4. Returns NULL if user not found or college_name is empty
-- 
-- Used in college manager policies to check:
-- students.college_name = current_user_college_name()
-- 
-- This allows college managers to see only students from their own college.
-- Only meaningful for users with role = 'college_manager'
CREATE OR REPLACE FUNCTION current_user_college_name()
RETURNS TEXT -- Returns the college name as text
LANGUAGE sql -- Function written in SQL (simple SELECT query)
SECURITY DEFINER -- Run with elevated privileges to bypass RLS on users table
STABLE -- Result doesn't change within a single query (user's college is stable)
AS $$
  -- Select the college_name from public.users for the currently authenticated user
  SELECT college_name 
  FROM public.users 
  WHERE id = auth.uid() -- auth.uid() returns current user's UUID from Supabase Auth
  LIMIT 1; -- Only one row should match, but LIMIT 1 for safety
$$;

-- Add function comment explaining its purpose and usage in policies
COMMENT ON FUNCTION current_user_college_name() IS 'Returns the college_name of the currently authenticated college manager. Used in RLS policies to restrict college managers to only their own college students.';

-- ============================================================================
-- FUNCTION: is_supervisor_for_department()
-- Checks if current user is a supervisor for a specific department
-- ============================================================================
-- This function helps supervisor policies check if they have permission
-- for a specific department.
-- 
-- How it works:
-- 1. Gets the current user's role via current_user_role()
-- 2. Checks if role matches the supervisor role for the given department
-- 3. Returns true if user is the supervisor for that department
-- 
-- Example usage in policy:
-- is_supervisor_for_department(department) -- checks if current user supervises this department
-- 
-- Department to role mapping:
-- 'Front Office' -> must be 'supervisor_fo'
-- 'Housekeeping' -> must be 'supervisor_hk'
-- 'Kitchen' -> must be 'supervisor_kt'
-- 'F&B Service' -> must be 'supervisor_fb'
CREATE OR REPLACE FUNCTION is_supervisor_for_department(dept department_name)
RETURNS BOOLEAN -- Returns true if current user supervises this department, false otherwise
LANGUAGE sql -- Function written in SQL (CASE expression)
STABLE -- Result doesn't change within a single query for the same department
AS $$
  -- Map department name to required supervisor role and check if current user has that role
  SELECT CASE dept
    WHEN 'Front Office' THEN current_user_role() = 'supervisor_fo' -- Front Office requires supervisor_fo role
    WHEN 'Housekeeping' THEN current_user_role() = 'supervisor_hk' -- Housekeeping requires supervisor_hk role
    WHEN 'Kitchen' THEN current_user_role() = 'supervisor_kt' -- Kitchen requires supervisor_kt role
    WHEN 'F&B Service' THEN current_user_role() = 'supervisor_fb' -- F&B Service requires supervisor_fb role
    ELSE false -- If department doesn't match any known department, return false
  END;
$$;

-- Add function comment explaining its purpose and usage in policies
COMMENT ON FUNCTION is_supervisor_for_department(department_name) IS 'Checks if the currently authenticated user is the supervisor for the specified department. Used in RLS policies to restrict supervisors to only their own department data.';

-- ============================================================================
-- END OF HELPER FUNCTIONS
-- These 3 functions will be used extensively in all subsequent policy files:
-- 1. current_user_role() - Most common, used in nearly every policy
-- 2. current_user_college_name() - Used in college manager policies
-- 3. is_supervisor_for_department() - Used in supervisor score policies
-- 
-- Next files: 004_ through 009_ will create RLS policies for each table
-- ============================================================================
