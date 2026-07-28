-- ============================================================================
-- URGENT FIX: Add INSERT policy for user registration
-- ============================================================================
-- RUN THIS IN SUPABASE SQL EDITOR IMMEDIATELY
-- 
-- Problem: POST /api/auth/register is failing with RLS policy violation:
--   "new row violates row-level security policy for table users"
-- 
-- Root Cause: The users table has RLS enabled but NO INSERT policy
-- 
-- Solution: Add INSERT policy to allow registration
-- ============================================================================

-- Drop if exists (in case this is being run multiple times)
DROP POLICY IF EXISTS users_insert_registration ON public.users;

-- Create INSERT policy for user registration
-- Allows unauthenticated INSERT (for new user registration)
CREATE POLICY users_insert_registration ON public.users
  FOR INSERT
  WITH CHECK (
    -- Allow insert during registration (no authenticated user yet)
    -- OR allow authenticated user to insert their own record
    auth.uid() IS NULL OR id = auth.uid()
  );

-- ============================================================================
-- Verification: Check that the policy was created
-- ============================================================================
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'users' AND policyname = 'users_insert_registration';

-- Expected output: One row showing the new policy

-- ============================================================================
-- After running this, try registration again with:
--   Full Name: selu
--   Email: selu@gmail.com
--   College: Hawassa Polytechnic College
-- 
-- It should now work without the 500 error.
-- ============================================================================
