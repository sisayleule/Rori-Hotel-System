-- ============================================================================
-- RESET TEST STUDENT PASSWORD FOR RLS TESTING
-- ============================================================================
-- This resets browser.test.student@gmail.com password to: TestStudent2026!
-- Run this in Supabase SQL Editor, then run test_rls_policies.js
-- ============================================================================

-- Step 1: Find the student's user ID
SELECT id, email, user_metadata->>'role' as role
FROM auth.users 
WHERE email = 'browser.test.student@gmail.com';

-- Step 2: Reset password (replace <USER_ID> with the UUID from step 1)
-- Password will be: TestStudent2026!
-- Bcrypt hash generated with: bcrypt.hash('TestStudent2026!', 10)
SELECT update_auth_password(
  '<USER_ID>',
  '$2b$10$rKz5vYxH0mLqVPQKZGx5D.FwF3PxXBqY7Gj4LHqW5O.wEV6k8.K2e'
);

-- ============================================================================
-- INSTRUCTIONS:
-- 1. Run the SELECT query above to get the user's UUID
-- 2. Copy the UUID from the 'id' column
-- 3. Replace <USER_ID> in the second query with that UUID
-- 4. Run the second query to reset the password
-- 5. Then run: node test_rls_policies.js
-- ============================================================================
