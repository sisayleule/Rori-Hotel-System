-- ============================================================================
-- PHASE 1 STEP 5: FEEDBACK, MESSAGES, NOTIFICATIONS, AND JOURNAL TABLES
-- ============================================================================
-- This file creates four remaining tables:
-- 1. student_feedback - replaces MongoDB StudentFeedback collection
-- 2. messages - replaces MongoDB Message collection
-- 3. notifications - replaces MongoDB Notification collection
-- 4. journal_entries - replaces MongoDB Journal collection (note table name change)
-- ============================================================================

-- ============================================================================
-- TABLE: student_feedback
-- Corresponds to: rori-hotel/server/models/StudentFeedback.js
-- Stores student feedback (complaints/recommendations) about departments
-- ============================================================================

CREATE TABLE IF NOT EXISTS student_feedback (
  -- Primary key: UUID replaces MongoDB ObjectId (_id)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Foreign key to student who submitted feedback
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,  -- Student who submitted feedback (cascade delete feedback when student deleted)
  
  -- Department and feedback details
  target_department department_name NOT NULL,  -- Department being given feedback about (one of 4 hotel departments)
  feedback_type feedback_type NOT NULL,        -- Type of feedback: complaint or recommendation
  message TEXT NOT NULL,                        -- Actual feedback content/message from student
  
  -- Submission timestamp
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- When feedback was submitted by student
  
  -- Automatic timestamp fields matching Mongoose timestamps: true option
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),    -- Record creation timestamp (Mongoose createdAt)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()     -- Last modification timestamp (Mongoose updatedAt) - NOT auto-updated (no trigger for this table)
);

-- Create index on student_id for fast lookups of all feedback from a student
CREATE INDEX IF NOT EXISTS idx_student_feedback_student_id ON student_feedback(student_id);

-- Add table comment
COMMENT ON TABLE student_feedback IS 'Student feedback submissions about departments. Migrated from MongoDB StudentFeedback collection.';

-- ============================================================================
-- TABLE: messages
-- Corresponds to: rori-hotel/server/models/Message.js
-- Stores direct messages between students and HR
-- ============================================================================

CREATE TABLE IF NOT EXISTS messages (
  -- Primary key: UUID replaces MongoDB ObjectId (_id)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Foreign keys for sender and receiver (both reference users table)
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,    -- User who sent the message (cascade delete messages when sender deleted)
  receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- User who receives the message (cascade delete messages when receiver deleted)
  
  -- Sender role for quick filtering (denormalized from users.role for performance)
  -- Stored separately to avoid join when listing messages by role
  sender_role user_role NOT NULL,               -- Role of sender at time of sending (denormalized for query performance)
  
  -- Message content
  message TEXT NOT NULL,                        -- Actual message text content
  
  -- Read status tracking
  is_read BOOLEAN NOT NULL DEFAULT false,       -- True if receiver has read this message, false if unread
  
  -- Automatic timestamp fields matching Mongoose timestamps: true option
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- Message sent timestamp (Mongoose createdAt)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()   -- Last modification timestamp (Mongoose updatedAt) - NOT auto-updated (no trigger for this table)
);

-- Create index on sender_id for fast lookups of messages sent by a user
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON messages(sender_id);

-- Create index on receiver_id for fast lookups of messages received by a user
-- This is critical for inbox queries and unread count calculations
CREATE INDEX IF NOT EXISTS idx_messages_receiver_id ON messages(receiver_id);

-- Create composite index on receiver_id and is_read for unread message count queries
-- Optimizes queries like: SELECT COUNT(*) WHERE receiver_id = ? AND is_read = false
CREATE INDEX IF NOT EXISTS idx_messages_receiver_unread ON messages(receiver_id, is_read);

-- Add table comment
COMMENT ON TABLE messages IS 'Direct messages between students and HR. Migrated from MongoDB Message collection. Includes indexes optimized for inbox and unread count queries.';

-- ============================================================================
-- TABLE: notifications
-- Corresponds to: rori-hotel/server/models/Notification.js
-- Stores system notifications for users (application updates, scores, etc.)
-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
  -- Primary key: UUID replaces MongoDB ObjectId (_id)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Foreign key to user receiving this notification
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- User who receives notification (cascade delete notifications when user deleted)
  
  -- Notification content fields
  title TEXT NOT NULL,                          -- Notification headline/title
  message TEXT NOT NULL,                        -- Detailed notification message content
  type notification_type NOT NULL,              -- Category of notification (message, application, approval, etc.)
  
  -- Navigation link (optional)
  -- When user clicks notification, frontend navigates to this path
  -- Example: /hr/applications/123 or /student/results
  link TEXT,                                    -- Frontend route to navigate to when notification clicked (optional)
  
  -- Read status tracking
  is_read BOOLEAN NOT NULL DEFAULT false,       -- True if user has read/seen this notification, false if unread
  
  -- Creation timestamp (no updated_at for notifications - they're immutable once created)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()  -- When notification was created (Mongoose createdAt)
);

-- Create index on user_id for fast lookups of all notifications for a user
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);

-- Create composite index on user_id and is_read for unread notification count queries
-- Optimizes queries like: SELECT COUNT(*) WHERE user_id = ? AND is_read = false
-- This is critical for the notification bell badge showing unread count
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read);

-- Add table comment explaining no updated_at field
COMMENT ON TABLE notifications IS 'System notifications for users. Migrated from MongoDB Notification collection. No updated_at field - notifications are immutable once created.';

-- ============================================================================
-- TABLE: journal_entries
-- Corresponds to: rori-hotel/server/models/Journal.js
-- NOTE: Table name changed from 'journals' to 'journal_entries' for clarity
-- Stores student daily reflection journal entries
-- ============================================================================

CREATE TABLE IF NOT EXISTS journal_entries (
  -- Primary key: UUID replaces MongoDB ObjectId (_id)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Foreign key to student who owns this journal entry
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,  -- Student who wrote this entry (cascade delete entries when student deleted)
  
  -- Journal entry content fields
  title TEXT NOT NULL,                          -- Entry title/headline
  content TEXT NOT NULL,                        -- Full entry text content (reflection, experiences, notes)
  
  -- Context fields
  department department_name NOT NULL,          -- Which department student was working in during this entry
  mood journal_mood,                            -- Student's mood/feeling for this day (optional)
  
  -- Entry date field - TYPE CHANGE FLAGGED FOR PHASE 4
  -- Original MongoDB Journal model stored date as String type (flexible but not type-safe)
  -- We change this to proper DATE type in Postgres for:
  -- 1. Type safety and validation
  -- 2. Proper date queries and comparisons
  -- 3. Correct sorting by date
  -- PHASE 4 MUST HANDLE: Frontend might send date as string, routes must parse to DATE
  -- PHASE 4 MUST HANDLE: API responses must format DATE back to string for frontend
  entry_date DATE NOT NULL,                     -- Date of journal entry (TYPE CHANGE: was String in MongoDB, now proper DATE - Phase 4 must handle conversion)
  
  -- Automatic timestamp fields matching Mongoose timestamps: true option
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- Record creation timestamp (Mongoose createdAt)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()   -- Last modification timestamp (Mongoose updatedAt) - NOT auto-updated (no trigger for this table)
);

-- Create composite index on student_id and entry_date for student journal queries
-- Optimizes queries like: SELECT * WHERE student_id = ? ORDER BY entry_date DESC
-- This is the primary query pattern for journal listing pages
CREATE INDEX IF NOT EXISTS idx_journal_entries_student_date ON journal_entries(student_id, entry_date DESC);

-- Add table comment explaining table name change and date type change
COMMENT ON TABLE journal_entries IS 'Student daily journal entries. Migrated from MongoDB Journal collection. Table name changed from journals to journal_entries for clarity.';

-- Add critical comment to entry_date explaining type change
COMMENT ON COLUMN journal_entries.entry_date IS 'TYPE CHANGE FLAGGED FOR PHASE 4: Original MongoDB stored as String, now proper DATE type. Phase 4 routes must parse string dates from frontend to DATE and format DATE back to string in responses.';

-- ============================================================================
-- END OF FILE
-- All four tables created successfully:
-- - student_feedback (with updated_at but no auto-update trigger)
-- - messages (with sender/receiver indexes, no auto-update trigger)
-- - notifications (with user/unread indexes, no updated_at field)
-- - journal_entries (with date type change flagged for Phase 4, no auto-update trigger)
-- 
-- Note: Only users, students, supervisor_scores, and final_results get auto-updated
-- updated_at fields via trigger (see 006_). The other tables either don't have
-- updated_at or don't auto-update it, matching original Mongoose behavior.
-- Ready for data migration in Phase 3
-- ============================================================================
