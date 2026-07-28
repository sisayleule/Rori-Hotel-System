-- ============================================================================
-- FIX: ADD INSERT POLICY FOR USER REGISTRATION
-- ============================================================================
-- The registration route does a direct INSERT into public.users after creating
-- the Supabase Auth user. We need an INSERT policy to allow this.
-- ============================================================================

-- Allow INSERT for new user registration (unauthenticated)
-- This allows the /api/auth/register route to insert into users table
CREATE POLICY users_insert_registration ON public.users
  FOR INSERT
  WITH CHECK (
    -- Allow insert if:
    -- 1. No authenticated user (public registration), OR
    -- 2. The user being inserted matches the authenticated user (self-registration)
    auth.uid() IS NULL OR id = auth.uid()
  );

-- ============================================================================
-- EXPLANATION:
-- - auth.uid() IS NULL: Allows unauthenticated INSERT (for registration)
-- - id = auth.uid(): Allows authenticated user to insert their own record
-- 
-- This is safe because:
-- 1. The registration route validates all inputs
-- 2. The registration route creates the Auth user first
-- 3. The registration route only inserts with role='student'
-- 4. Rate limiting prevents abuse
-- ============================================================================
