-- ============================================================================
-- PHASE 2 STEP 4D: RLS POLICIES FOR FINAL_RESULTS TABLE
-- ============================================================================
-- This file creates Row Level Security policies for the public.final_results table.
-- These policies replace Express middleware checks from rori-hotel/server/routes/results.js
-- 
-- CRITICAL VISIBILITY LOGIC:
-- Students can only see their final results if:
-- 1. Result has been published by HR (published_at is NOT NULL), AND
-- 2. For college-linked students: result_published_by_college = true
-- This implements the college manager approval workflow requirement
-- ============================================================================

-- ============================================================================
-- POLICY: final_results_read_own_published
-- Replaces: protect middleware + requireRole('student') + GET /api/students/:studentId/results
-- Allows: Students can read their own final result ONLY if visibility conditions are met
-- ============================================================================
-- CRITICAL: This policy implements the college manager approval gate
-- Students cannot see results until their college manager approves (if they have a college)
CREATE POLICY final_results_read_own_published ON public.final_results
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    -- Student can read result if it's their own student record
    student_id IN (
      SELECT id FROM public.students WHERE user_id = auth.uid() -- Get student id for current authenticated user
    )
    -- AND result has been published by HR
    AND published_at IS NOT NULL -- HR must have published the result first
    -- AND (for college students) college manager has also published it
    AND (
      -- Either: Student has no college (college_name is empty) - no college approval needed
      NOT EXISTS (
        SELECT 1 FROM public.students 
        WHERE students.id = final_results.student_id 
          AND students.college_name != '' -- Student has a college
          AND students.college_name IS NOT NULL -- College name is not null
      )
      -- OR: Student has a college AND college manager has published the result
      OR EXISTS (
        SELECT 1 FROM public.students 
        WHERE students.id = final_results.student_id 
          AND students.result_published_by_college = true -- CRITICAL: College manager approval flag
      )
    )
  );

-- ============================================================================
-- POLICY: final_results_read_all_hr
-- Replaces: protect middleware + requireRole('hr') + GET /api/results/all
-- Allows: HR users can read all final results (for HR dashboard and scores page)
-- ============================================================================
CREATE POLICY final_results_read_all_hr ON public.final_results
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can read all results
  );

-- ============================================================================
-- POLICY: final_results_read_own_college
-- Replaces: protect middleware + requireRole('college_manager') + college filtering
-- Allows: College managers can read results for students from their own college
-- ============================================================================
CREATE POLICY final_results_read_own_college ON public.final_results
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() = 'college_manager' -- Current user must be a college manager
    AND EXISTS (
      SELECT 1 FROM public.students 
      WHERE students.id = final_results.student_id -- Link to the student for this result
        AND students.college_name = current_user_college_name() -- Student's college matches manager's college
    )
  );

-- ============================================================================
-- POLICY: final_results_insert_hr
-- Replaces: protect middleware + requireRole('hr') + POST /api/results/publish
-- Allows: HR users can create final results (when publishing results)
-- ============================================================================
CREATE POLICY final_results_insert_hr ON public.final_results
  FOR INSERT -- This policy applies to INSERT queries (creating new data)
  WITH CHECK (
    current_user_role() = 'hr' -- Only HR users can insert new final results
  );

-- ============================================================================
-- POLICY: final_results_update_hr
-- Replaces: protect middleware + requireRole('hr') + PUT /api/results/:id
-- Allows: HR users can update final results (certificate regeneration, score updates)
-- ============================================================================
CREATE POLICY final_results_update_hr ON public.final_results
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    current_user_role() = 'hr' -- Only HR users can update final results
  );

-- ============================================================================
-- NO DELETE POLICY FOR FINAL_RESULTS
-- Final results are permanent records and are not deleted
-- If a result needs to be "removed", HR can update published_at to NULL to unpublish it
-- ============================================================================

-- ============================================================================
-- END OF FINAL_RESULTS TABLE POLICIES
-- Summary of policies created:
-- 1. final_results_read_own_published - Students read their own PUBLISHED results with college approval check
-- 2. final_results_read_all_hr - HR reads all results
-- 3. final_results_read_own_college - College managers read their college's results
-- 4. final_results_insert_hr - HR inserts new results
-- 5. final_results_update_hr - HR updates results
-- 
-- CRITICAL VISIBILITY LOGIC IN POLICY #1:
-- Students can only see results if:
-- - published_at IS NOT NULL (HR published), AND
-- - (No college OR result_published_by_college = true)
-- 
-- This implements the workflow:
-- HR publishes -> College manager reviews -> College manager publishes -> Student sees result
-- 
-- For students without a college, they see results immediately after HR publishes
-- For students with a college, they must wait for college manager approval
-- ============================================================================
