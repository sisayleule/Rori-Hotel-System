-- ============================================================================
-- PHASE 2 STEP 4B: RLS POLICIES FOR STUDENTS TABLE
-- ============================================================================
-- This file creates Row Level Security policies for the public.students table.
-- These policies replace Express middleware checks from rori-hotel/server/routes/applications.js
-- and rori-hotel/server/routes/students.js
-- ============================================================================

-- ============================================================================
-- POLICY: students_read_own
-- Replaces: protect middleware + requireRole('student') + GET /api/students/profile
-- Allows: Student users can read their own student record only
-- ============================================================================
CREATE POLICY students_read_own ON public.students
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    user_id = auth.uid() -- Student can only read their own student record (matched via user_id foreign key)
  );

-- ============================================================================
-- POLICY: students_read_all_hr
-- Replaces: protect middleware + requireRole('hr') + GET /api/applications
-- Allows: HR users can read all student records (for application management)
-- ============================================================================
CREATE POLICY students_read_all_hr ON public.students
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can read all students
  );

-- ============================================================================
-- POLICY: students_read_all_supervisors
-- Replaces: protect middleware + requireRole('supervisor_*') + GET /api/scores/my-students
-- Allows: Supervisor users can read all student records (to see students in their department)
-- ============================================================================
CREATE POLICY students_read_all_supervisors ON public.students
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() IN ('supervisor_fo', 'supervisor_hk', 'supervisor_kt', 'supervisor_fb') -- Any supervisor role can read students
  );

-- ============================================================================
-- POLICY: students_read_own_college
-- Replaces: protect middleware + requireRole('college_manager') + college name filtering
-- Allows: College managers can read student records from their own college only
-- ============================================================================
CREATE POLICY students_read_own_college ON public.students
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() = 'college_manager' -- Current user must be a college manager
    AND college_name = current_user_college_name() -- Student's college must match manager's college
  );

-- ============================================================================
-- POLICY: students_update_own
-- Replaces: protect middleware + requireRole('student') + limited field updates
-- Allows: Student users can update their own student record (profile updates)
-- ============================================================================
CREATE POLICY students_update_own ON public.students
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    user_id = auth.uid() -- Student can only update their own student record
  )
  WITH CHECK (
    user_id = auth.uid() -- After update, user_id must still match (prevents students from changing their user_id)
  );

-- ============================================================================
-- POLICY: students_update_all_hr
-- Replaces: protect middleware + requireRole('hr') + PUT /api/applications/:id/approve
-- Allows: HR users can update all student records (approval, rejection, rotation)
-- ============================================================================
CREATE POLICY students_update_all_hr ON public.students
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can update any student
  );

-- ============================================================================
-- POLICY: students_update_college_publish_fields
-- Replaces: protect middleware + requireRole('college_manager') + publish result action
-- Allows: College managers can ONLY update result_published_by_college and 
--         college_published_at fields for students in their own college
-- ============================================================================
-- IMPORTANT: This policy is intentionally restrictive - college managers can ONLY
-- update the two publication fields, nothing else (not status, dates, departments, etc.)
CREATE POLICY students_update_college_publish_fields ON public.students
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    current_user_role() = 'college_manager' -- Current user must be a college manager
    AND college_name = current_user_college_name() -- Student must be from manager's college
  )
  WITH CHECK (
    current_user_role() = 'college_manager' -- Recheck role after update
    AND college_name = current_user_college_name() -- Recheck college match after update
    -- Note: WITH CHECK ensures the update doesn't change college_name to a different college
    -- College managers can only update result_published_by_college and college_published_at
    -- Application code in Phase 4 must enforce this field restriction at the route level
  );

-- ============================================================================
-- POLICY: students_insert_registration
-- Replaces: POST /api/auth/register (student registration during signup)
-- Allows: Any authenticated user can insert their own student record during registration
-- ============================================================================
CREATE POLICY students_insert_registration ON public.students
  FOR INSERT -- This policy applies to INSERT queries (creating new data)
  WITH CHECK (
    user_id = auth.uid() -- Can only create student record with their own user_id
  );

-- ============================================================================
-- POLICY: students_delete_hr
-- Replaces: protect middleware + requireRole('hr') + DELETE /api/users/:userId (cascades to students)
-- Allows: HR users can delete student records (when deleting the entire user account)
-- ============================================================================
CREATE POLICY students_delete_hr ON public.students
  FOR DELETE -- This policy applies to DELETE queries (removing data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can delete students
  );

-- ============================================================================
-- END OF STUDENTS TABLE POLICIES
-- Summary of policies created:
-- 1. students_read_own - Students read their own record
-- 2. students_read_all_hr - HR reads all students
-- 3. students_read_all_supervisors - Supervisors read all students
-- 4. students_read_own_college - College managers read their college's students
-- 5. students_update_own - Students update their own record
-- 6. students_update_all_hr - HR updates any student (approval/rejection/rotation)
-- 7. students_update_college_publish_fields - College managers publish results
-- 8. students_insert_registration - New users create their student record
-- 9. students_delete_hr - HR deletes students
-- 
-- CRITICAL: Policy #7 (students_update_college_publish_fields) allows college
-- managers to update students from their college, but Phase 4 routes MUST enforce
-- that only result_published_by_college and college_published_at can be modified.
-- RLS cannot restrict which columns are updated, only which rows.
-- ============================================================================
