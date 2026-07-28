-- ============================================================================
-- PHASE 2 STEP 4A: RLS POLICIES FOR USERS TABLE
-- ============================================================================
-- This file creates Row Level Security policies for the public.users table.
-- These policies replace Express middleware checks from rori-hotel/server/middleware/authMiddleware.js
-- and route-level requireRole() checks.
-- ============================================================================

-- ============================================================================
-- POLICY: users_read_own
-- Replaces: protect middleware + checking req.user.id === userId
-- Allows: Any authenticated user can read their own user record
-- ============================================================================
CREATE POLICY users_read_own ON public.users
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    id = auth.uid() -- User can only read rows where the user id matches their authenticated UUID
  );

-- ============================================================================
-- POLICY: users_read_all_hr
-- Replaces: protect middleware + requireRole('hr')
-- Allows: HR users can read all user records (for user management page)
-- ============================================================================
CREATE POLICY users_read_all_hr ON public.users
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can read all users
  );

-- ============================================================================
-- POLICY: users_read_students_college_manager
-- Replaces: protect middleware + requireRole('college_manager') + college name filtering
-- Allows: College managers can read user records where role='student' AND
--         the student's college matches the manager's college
-- ============================================================================
CREATE POLICY users_read_students_college_manager ON public.users
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() = 'college_manager' -- Current user must be a college manager
    AND role = 'student' -- Can only read student user records (not other managers/HR/supervisors)
    AND EXISTS ( -- Check if there's a matching student record with same college
      SELECT 1 
      FROM public.students 
      WHERE students.user_id = users.id -- Link to this user's student profile
        AND students.college_name = current_user_college_name() -- Student's college matches manager's college
    )
  );

-- ============================================================================
-- POLICY: users_update_own
-- Replaces: protect middleware + checking req.user.id === userId (for settings page)
-- Allows: Any authenticated user can update their own user record
-- ============================================================================
CREATE POLICY users_update_own ON public.users
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    id = auth.uid() -- User can only update rows where the user id matches their authenticated UUID
  )
  WITH CHECK (
    id = auth.uid() -- Additional check: after update, id must still match auth.uid() (prevents changing your own id)
  );

-- ============================================================================
-- POLICY: users_update_all_hr
-- Replaces: protect middleware + requireRole('hr') (for user management - ban/unban)
-- Allows: HR users can update all user records (for banning, profile updates)
-- ============================================================================
CREATE POLICY users_update_all_hr ON public.users
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can update any user
  );

-- ============================================================================
-- POLICY: users_delete_hr
-- Replaces: protect middleware + requireRole('hr') + DELETE /api/users/:userId
-- Allows: HR users can delete user accounts (for user management)
-- ============================================================================
CREATE POLICY users_delete_hr ON public.users
  FOR DELETE -- This policy applies to DELETE queries (removing data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can delete users
  );

-- ============================================================================
-- NO INSERT POLICY FOR USERS
-- User creation happens through Supabase Auth signup, not direct INSERT
-- Phase 3 migration script will use service role key which bypasses RLS
-- Phase 4 new user registration will use Supabase Auth API (also bypasses RLS)
-- ============================================================================

-- ============================================================================
-- END OF USERS TABLE POLICIES
-- Summary of policies created:
-- 1. users_read_own - Users read their own record
-- 2. users_read_all_hr - HR reads all users
-- 3. users_read_students_college_manager - College managers read their students' user records
-- 4. users_update_own - Users update their own record (settings page)
-- 5. users_update_all_hr - HR updates any user (ban/unban)
-- 6. users_delete_hr - HR deletes users
-- 
-- These policies exactly match the Express middleware authorization logic:
-- - protect middleware -> auth.uid() exists
-- - requireRole('hr') -> current_user_role() = 'hr'
-- - requireRole('college_manager') -> current_user_role() = 'college_manager'
-- - req.user.id === userId -> id = auth.uid()
-- ============================================================================
