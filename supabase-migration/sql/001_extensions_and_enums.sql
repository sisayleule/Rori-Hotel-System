-- ============================================================================
-- PHASE 1 STEP 1: EXTENSIONS AND ENUM TYPES
-- ============================================================================
-- This file enables required Postgres extensions and creates enum types
-- that replace Mongoose schema enum validations from the original models.
-- All enums are wrapped in DO blocks for re-run safety (idempotent).
-- ============================================================================

-- Enable pgcrypto extension for UUID generation (gen_random_uuid function)
-- Used for primary keys across all tables replacing MongoDB ObjectId
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- ENUM: user_role
-- Replaces: User model role enum from rori-hotel/server/models/User.js
-- Values match exactly: student, hr, supervisor_fo, supervisor_hk, supervisor_kt, supervisor_fb, college_manager
-- ============================================================================
DO $$ 
BEGIN
  -- Create user_role enum type with all 7 possible roles in the system
  CREATE TYPE user_role AS ENUM (
    'student',           -- Student/trainee users who apply and complete internships
    'hr',                -- HR managers who approve applications and publish results
    'supervisor_fo',     -- Front Office department supervisor who scores students
    'supervisor_hk',     -- Housekeeping department supervisor who scores students
    'supervisor_kt',     -- Kitchen department supervisor who scores students
    'supervisor_fb',     -- F&B Service department supervisor who scores students
    'college_manager'    -- College managers who approve results for their students (Phase 1 addition)
  );
EXCEPTION
  -- If enum already exists from previous run, silently continue
  WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- ENUM: student_status
-- Replaces: Student model status enum from rori-hotel/server/models/Student.js
-- Values match exactly: pending, approved, rejected
-- ============================================================================
DO $$ 
BEGIN
  -- Create student_status enum for application workflow states
  CREATE TYPE student_status AS ENUM (
    'pending',   -- Initial state after registration, awaiting HR review
    'approved',  -- HR approved the application, student can begin internship
    'rejected'   -- HR rejected the application with a reason
  );
EXCEPTION
  -- If enum already exists from previous run, silently continue
  WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- ENUM: department_name
-- Replaces: Student model departmentPreference and currentDepartment enums
-- Also used in SupervisorScore model department field
-- Values match exactly: Front Office, Housekeeping, Kitchen, F&B Service
-- ============================================================================
DO $$ 
BEGIN
  -- Create department_name enum for all 4 hotel departments in rotation system
  CREATE TYPE department_name AS ENUM (
    'Front Office',  -- Reception, check-in/check-out, guest services
    'Housekeeping',  -- Room cleaning, laundry, maintenance
    'Kitchen',       -- Food preparation, cooking, kitchen operations
    'F&B Service'    -- Food & Beverage service, restaurant, bar service
  );
EXCEPTION
  -- If enum already exists from previous run, silently continue
  WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- ENUM: feedback_type
-- Replaces: StudentFeedback model feedbackType enum from rori-hotel/server/models/StudentFeedback.js
-- Values match exactly: complaint, recommendation
-- ============================================================================
DO $$ 
BEGIN
  -- Create feedback_type enum for student feedback categories
  CREATE TYPE feedback_type AS ENUM (
    'complaint',       -- Student complaint about department or experience
    'recommendation'   -- Student suggestion or positive recommendation
  );
EXCEPTION
  -- If enum already exists from previous run, silently continue
  WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- ENUM: notification_type
-- Replaces: Notification model type field from rori-hotel/server/utils/notifications.js
-- Values: message, application, approval, rejection, score, result, feedback, attendance
-- Note: attendance type kept for completeness even though attendance feature was removed
-- ============================================================================
DO $$ 
BEGIN
  -- Create notification_type enum for all notification categories in the system
  CREATE TYPE notification_type AS ENUM (
    'message',       -- New message received notification
    'application',   -- New student application submitted (HR notification)
    'approval',      -- Application approved by HR (student notification)
    'rejection',     -- Application rejected by HR (student notification)
    'score',         -- Supervisor submitted score (HR/student notification)
    'result',        -- Final result published (student notification)
    'feedback',      -- Student submitted feedback (HR notification)
    'attendance'     -- Attendance-related notification (kept for compatibility, feature removed)
  );
EXCEPTION
  -- If enum already exists from previous run, silently continue
  WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- ENUM: journal_mood
-- Replaces: Journal model mood field from rori-hotel/server/models/Journal.js
-- Values match exactly: great, good, okay, tired, difficult
-- ============================================================================
DO $$ 
BEGIN
  -- Create journal_mood enum for student daily reflection mood tracking
  CREATE TYPE journal_mood AS ENUM (
    'great',      -- Excellent day, very positive experience
    'good',       -- Good day, positive experience
    'okay',       -- Average day, neutral experience
    'tired',      -- Exhausting day, low energy
    'difficult'   -- Challenging day, negative experience
  );
EXCEPTION
  -- If enum already exists from previous run, silently continue
  WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- END OF FILE
-- All extensions and enum types created successfully
-- These enums provide type safety and validation at the database level,
-- replacing Mongoose schema enum validations from the original MongoDB models
-- ============================================================================
