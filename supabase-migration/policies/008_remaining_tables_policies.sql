-- ============================================================================
-- PHASE 2 STEP 4E: RLS POLICIES FOR REMAINING TABLES
-- ============================================================================
-- This file creates Row Level Security policies for the remaining 4 tables:
-- 1. student_feedback
-- 2. messages
-- 3. notifications
-- 4. journal_entries
-- ============================================================================

-- ============================================================================
-- STUDENT_FEEDBACK TABLE POLICIES
-- ============================================================================

-- POLICY: student_feedback_insert_own
-- Replaces: protect middleware + requireRole('student') + POST /api/feedback
-- Allows: Students can insert their own feedback
CREATE POLICY student_feedback_insert_own ON public.student_feedback
  FOR INSERT -- This policy applies to INSERT queries (creating new data)
  WITH CHECK (
    -- Feedback being inserted must have student_id matching current user's student record
    student_id IN (
      SELECT id FROM public.students WHERE user_id = auth.uid() -- Get student id for current authenticated user
    )
  );

-- POLICY: student_feedback_read_own
-- Replaces: protect middleware + requireRole('student') + filtering by studentId
-- Allows: Students can read their own feedback submissions
CREATE POLICY student_feedback_read_own ON public.student_feedback
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    -- Student can read feedback if it belongs to their student record
    student_id IN (
      SELECT id FROM public.students WHERE user_id = auth.uid() -- Get student id for current authenticated user
    )
  );

-- POLICY: student_feedback_read_all_hr
-- Replaces: protect middleware + requireRole('hr') + GET /api/feedback
-- Allows: HR users can read all student feedback
CREATE POLICY student_feedback_read_all_hr ON public.student_feedback
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can read all feedback
  );

-- ============================================================================
-- MESSAGES TABLE POLICIES
-- ============================================================================

-- POLICY: messages_read_participant
-- Replaces: protect middleware + filtering by sender or receiver
-- Allows: Users can read messages where they are either sender or receiver
CREATE POLICY messages_read_participant ON public.messages
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    sender_id = auth.uid() -- User is the sender
    OR receiver_id = auth.uid() -- User is the receiver
  );

-- POLICY: messages_insert_as_sender
-- Replaces: protect middleware + POST /api/messages
-- Allows: Users can insert messages where they are the sender
CREATE POLICY messages_insert_as_sender ON public.messages
  FOR INSERT -- This policy applies to INSERT queries (creating new data)
  WITH CHECK (
    sender_id = auth.uid() -- Message being inserted must have current user as sender
  );

-- POLICY: messages_update_own_as_receiver
-- Replaces: protect middleware + marking message as read
-- Allows: Users can update messages where they are the receiver (for marking as read)
CREATE POLICY messages_update_own_as_receiver ON public.messages
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    receiver_id = auth.uid() -- Can only update messages where current user is the receiver
  )
  WITH CHECK (
    receiver_id = auth.uid() -- After update, receiver must still be current user
  );

-- ============================================================================
-- NOTIFICATIONS TABLE POLICIES
-- ============================================================================

-- POLICY: notifications_read_own
-- Replaces: protect middleware + GET /api/notifications
-- Allows: Users can read only their own notifications
CREATE POLICY notifications_read_own ON public.notifications
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    user_id = auth.uid() -- User can only read notifications addressed to them
  );

-- POLICY: notifications_update_own
-- Replaces: protect middleware + PUT /api/notifications/:id/read
-- Allows: Users can update only their own notifications (for marking as read)
CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    user_id = auth.uid() -- Can only update notifications addressed to current user
  )
  WITH CHECK (
    user_id = auth.uid() -- After update, notification must still be addressed to current user
  );

-- POLICY: notifications_delete_own
-- Replaces: protect middleware + DELETE /api/notifications/:id
-- Allows: Users can delete only their own notifications
CREATE POLICY notifications_delete_own ON public.notifications
  FOR DELETE -- This policy applies to DELETE queries (removing data)
  USING (
    user_id = auth.uid() -- Can only delete notifications addressed to current user
  );

-- POLICY: notifications_insert_system
-- Replaces: Server-side notification creation from routes/controllers
-- Allows: Service role (backend) can insert notifications for any user
-- Note: This policy is permissive because notification creation happens server-side
-- Regular users don't insert notifications - only backend code with service role key does
CREATE POLICY notifications_insert_system ON public.notifications
  FOR INSERT -- This policy applies to INSERT queries (creating new data)
  WITH CHECK (
    true -- Allow all inserts (in practice, only service role backend will insert)
  );

-- ============================================================================
-- JOURNAL_ENTRIES TABLE POLICIES
-- ============================================================================

-- POLICY: journal_entries_read_own
-- Replaces: protect middleware + requireRole('student') + GET /api/journal/my-entries
-- Allows: Students can read only their own journal entries
CREATE POLICY journal_entries_read_own ON public.journal_entries
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    -- Student can read entries if they belong to their student record
    student_id IN (
      SELECT id FROM public.students WHERE user_id = auth.uid() -- Get student id for current authenticated user
    )
  );

-- POLICY: journal_entries_read_all_hr
-- Replaces: protect middleware + requireRole('hr') + GET /api/journal/student/:studentId
-- Allows: HR users can read all journal entries (for monitoring student reflections)
CREATE POLICY journal_entries_read_all_hr ON public.journal_entries
  FOR SELECT -- This policy applies to SELECT queries (reading data)
  USING (
    current_user_role() = 'hr' -- Only users with HR role can read all journal entries
  );

-- POLICY: journal_entries_insert_own
-- Replaces: protect middleware + requireRole('student') + POST /api/journal
-- Allows: Students can insert their own journal entries
CREATE POLICY journal_entries_insert_own ON public.journal_entries
  FOR INSERT -- This policy applies to INSERT queries (creating new data)
  WITH CHECK (
    -- Journal entry being inserted must have student_id matching current user's student record
    student_id IN (
      SELECT id FROM public.students WHERE user_id = auth.uid() -- Get student id for current authenticated user
    )
  );

-- POLICY: journal_entries_update_own
-- Replaces: protect middleware + requireRole('student') + PUT /api/journal/:id
-- Allows: Students can update only their own journal entries
CREATE POLICY journal_entries_update_own ON public.journal_entries
  FOR UPDATE -- This policy applies to UPDATE queries (modifying data)
  USING (
    -- Can only update entries that belong to current user's student record
    student_id IN (
      SELECT id FROM public.students WHERE user_id = auth.uid() -- Get student id for current authenticated user
    )
  )
  WITH CHECK (
    -- After update, entry must still belong to current user's student record
    student_id IN (
      SELECT id FROM public.students WHERE user_id = auth.uid() -- Get student id for current authenticated user
    )
  );

-- POLICY: journal_entries_delete_own
-- Replaces: protect middleware + requireRole('student') + DELETE /api/journal/:entryId
-- Allows: Students can delete only their own journal entries
CREATE POLICY journal_entries_delete_own ON public.journal_entries
  FOR DELETE -- This policy applies to DELETE queries (removing data)
  USING (
    -- Can only delete entries that belong to current user's student record
    student_id IN (
      SELECT id FROM public.students WHERE user_id = auth.uid() -- Get student id for current authenticated user
    )
  );

-- ============================================================================
-- END OF REMAINING TABLES POLICIES
-- ============================================================================
-- Summary of policies created:
-- 
-- STUDENT_FEEDBACK (3 policies):
-- 1. student_feedback_insert_own - Students insert their own feedback
-- 2. student_feedback_read_own - Students read their own feedback
-- 3. student_feedback_read_all_hr - HR reads all feedback
-- 
-- MESSAGES (3 policies):
-- 1. messages_read_participant - Users read messages they're part of
-- 2. messages_insert_as_sender - Users send messages
-- 3. messages_update_own_as_receiver - Users mark messages as read
-- 
-- NOTIFICATIONS (4 policies):
-- 1. notifications_read_own - Users read their own notifications
-- 2. notifications_update_own - Users mark notifications as read
-- 3. notifications_delete_own - Users delete their own notifications
-- 4. notifications_insert_system - Backend creates notifications (permissive)
-- 
-- JOURNAL_ENTRIES (5 policies):
-- 1. journal_entries_read_own - Students read their own entries
-- 2. journal_entries_read_all_hr - HR reads all entries
-- 3. journal_entries_insert_own - Students create entries
-- 4. journal_entries_update_own - Students edit their entries
-- 5. journal_entries_delete_own - Students delete their entries
-- 
-- All policies match the Express middleware authorization patterns exactly
-- ============================================================================
