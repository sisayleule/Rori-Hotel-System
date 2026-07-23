-- ============================================================================
-- PHASE 2 STEP 4C: RLS POLICIES FOR SUPERVISOR_SCORES TABLE
-- ============================================================================
-- This file creates Row Level Security policies for the public.supervisor_scores table.
-- These policies replace Express middleware checks from rori-hotel/server/routes/scores.js
-- ============================================================================

-- ============================================================================
-- POLICY: supervisor_scores_read_own_student
-- Replaces: protect middleware + requireRole('student') + filtering by studentId
-- Allows: Students can read only their own scores
-- ============================================================================
CREATE POLICY supervisor_scores_read_own_student ON public.supervisor_scores
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    -- Student can read scores if the score belongs to their student record
    student_id IN (
      SELECT id FROM public.students WHERE user_id = auth.uid() -- Get student id for current authenticated user
    )
  );

-- ============================================================================
-- POLICY: supervisor_scores_read_all_hr
-- Replaces: protect middleware + requireRole('hr') + GET /api/scores/all
-- Allows: HR users can read all supervisor scores (for HR dashboard and scores page)
-- ============================================================================
CREATE POLICY supervisor_scores_read_all_hr ON public.supervisor_scores
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can read all scores
  );

-- ============================================================================
-- POLICY: supervisor_scores_read_own_submitted
-- Replaces: protect middleware + requireRole('supervisor_*') + filtering by supervisorId
-- Allows: Supervisors can read scores they have submitted
-- ============================================================================
CREATE POLICY supervisor_scores_read_own_submitted ON public.supervisor_scores
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    supervisor_id = auth.uid() -- Supervisor can read scores where they are the supervisor who submitted it
  );

-- ============================================================================
-- POLICY: supervisor_scores_insert_own_department
-- Replaces: protect middleware + requireRole('supervisor_*') + POST /api/scores
-- Allows: Supervisors can insert scores for their own department only
-- ============================================================================
CREATE POLICY supervisor_scores_insert_own_department ON public.supervisor_scores
  FOR INSERT -- This policy applies to INSERT queries (creating new data)
  WITH CHECK (
    supervisor_id = auth.uid() -- Score being inserted must have current user as the supervisor
    AND is_supervisor_for_department(department) -- Department in the score must match supervisor's role (helper function checks this)
  );

-- ============================================================================
-- POLICY: supervisor_scores_update_own_department
-- Replaces: protect middleware + requireRole('supervisor_*') + PUT /api/scores/:id
-- Allows: Supervisors can update scores they submitted in their own department
-- ============================================================================
CREATE POLICY supervisor_scores_update_own_department ON public.supervisor_scores
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    supervisor_id = auth.uid() -- Can only update scores where current user is the supervisor
    AND is_supervisor_for_department(department) -- Department must match supervisor's role
  )
  WITH CHECK (
    supervisor_id = auth.uid() -- After update, supervisor_id must still be current user
    AND is_supervisor_for_department(department) -- After update, department must still match supervisor's role
  );

-- ============================================================================
-- NO DELETE POLICY FOR SUPERVISOR_SCORES
-- Scores are not deleted in the current system - they are permanent records
-- If deletion is needed in the future, it would be HR-only
-- ============================================================================

-- ============================================================================
-- END OF SUPERVISOR_SCORES TABLE POLICIES
-- Summary of policies created:
-- 1. supervisor_scores_read_own_student - Students read their own scores
-- 2. supervisor_scores_read_all_hr - HR reads all scores
-- 3. supervisor_scores_read_own_submitted - Supervisors read scores they submitted
-- 4. supervisor_scores_insert_own_department - Supervisors insert scores for their department
-- 5. supervisor_scores_update_own_department - Supervisors update their own scores
-- 
-- These policies enforce:
-- - Students can only see their own scores
-- - HR can see all scores (admin access)
-- - Supervisors can only create/update scores for their specific department
-- - Supervisor department matching uses is_supervisor_for_department() helper function
-- - No one can delete scores (permanent records)
-- ============================================================================
