-- Re-enable RLS on users table with proper INSERT policy
-- This should work because service role key bypasses RLS anyway

-- Step 1: Re-enable RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Step 2: Add INSERT policy for registration (belt-and-suspenders approach)
DROP POLICY IF EXISTS users_insert_registration ON public.users;

CREATE POLICY users_insert_registration ON public.users
  FOR INSERT
  WITH CHECK (
    -- Allow unauthenticated registration OR authenticated self-insert
    auth.uid() IS NULL OR id = auth.uid()
  );

-- Step 3: Verify RLS is enabled and policy exists
SELECT 
  tablename, 
  rowsecurity as "RLS Enabled"
FROM pg_tables 
WHERE schemaname = 'public' AND tablename = 'users';

SELECT 
  policyname,
  cmd as "Operation",
  with_check as "Check Expression"
FROM pg_policies
WHERE tablename = 'users' AND policyname = 'users_insert_registration';
