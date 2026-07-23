-- ============================================================================
-- PHASE 1 STEP 3: STUDENTS TABLE
-- ============================================================================
-- This file creates the students table which replaces the MongoDB Student collection.
-- Corresponds to: rori-hotel/server/models/Student.js
-- Includes all fields from current Student model including:
-- - Rotation system fields (currentDepartment, completedDepartments, departmentRotationOrder)
-- - College manager system fields (collegeName, collegeManagerId, resultPublishedByCollege, collegePublishedAt)
-- - File upload fields (profilePhoto, internshipLetter stored as Cloudinary URLs)
-- ============================================================================

-- Create students table with complete Student model fields
CREATE TABLE IF NOT EXISTS students (
  -- Primary key: UUID replaces MongoDB ObjectId (_id)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Foreign key to users table (required) - links student record to user account
  -- This is the only required field in Student model - all others are optional
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- Parent user account (required, cascade delete student when user deleted)
  
  -- University and identification fields (all optional in Student model)
  university_name TEXT,                       -- Academic institution name (optional, can be empty)
  student_id_number TEXT,                     -- University registrar ID number (optional, can be empty)
  
  -- Department preference and rotation system fields
  department_preference department_name,      -- Student's preferred starting department (optional, informational only)
  current_department department_name,         -- Department student is currently working in (set by HR on approval)
  completed_departments department_name[],    -- Array of departments student has finished (populated as student rotates)
  department_rotation_order department_name[], -- Exact sequence of 4 departments for this student (set by HR on approval)
  
  -- Contact and profile fields
  phone_number TEXT,                          -- Student phone number with country code (optional)
  profile_photo TEXT,                         -- Cloudinary URL for student's profile photo (optional)
  internship_letter TEXT,                     -- Cloudinary URL for university internship permission letter PDF (optional)
  
  -- Application status workflow fields
  status student_status NOT NULL DEFAULT 'pending',  -- Application state: pending, approved, rejected
  rejection_note TEXT,                        -- HR's explanation if application rejected (null if not rejected)
  
  -- Internship date range fields (set by HR on approval)
  start_date DATE,                            -- Internship start date (null until approved)
  end_date DATE,                              -- Internship end date (null until approved)
  
  -- Supervisor grading control field
  -- When false, supervisors cannot submit scores for this student yet
  -- HR toggles this to control when scoring is allowed
  is_approved_for_grading BOOLEAN NOT NULL DEFAULT false,  -- Lock/unlock supervisor score submissions (HR control)
  
  -- ========================================================================
  -- COLLEGE MANAGER SYSTEM FIELDS (Phase 1 college manager feature)
  -- These 4 fields implement the college approval workflow for student results
  -- ========================================================================
  
  -- College identification field
  -- Set during registration when student selects their college from dropdown
  -- Examples: 'Hawassa Polytechnic College', 'Selam College', 'Other', or empty string
  college_name TEXT NOT NULL DEFAULT '',      -- Name of college student belongs to (set at registration)
  
  -- Link to college manager account
  -- Automatically populated during registration by finding college_manager user with matching college_name
  -- Null if student's college has no manager or student selected 'Other'
  college_manager_id UUID REFERENCES users(id), -- College manager account managing this student (auto-linked at registration)
  
  -- CRITICAL VISIBILITY GATE - This field controls whether student can see their result
  -- Workflow: HR publishes result → college manager reviews → college manager sets this to true → student sees result
  -- Phase 4 routes MUST respect this field exactly:
  -- - When false: student cannot see result even if HR published it (show pending message)
  -- - When true: student can see their full result
  -- This is the key field that implements the college approval requirement
  result_published_by_college BOOLEAN NOT NULL DEFAULT false,  -- CRITICAL: Controls student result visibility (false = hidden, true = visible)
  
  -- Audit timestamp for when college manager published result to student
  -- Set automatically when result_published_by_college changes from false to true
  -- Useful for tracking and showing student when their result was released
  college_published_at TIMESTAMPTZ,           -- Timestamp when college manager published result (null until published)
  
  -- Automatic timestamp fields matching Mongoose timestamps: true option
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- Record creation timestamp (Mongoose createdAt)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()   -- Last modification timestamp (Mongoose updatedAt) - auto-updated by trigger in 006_
);

-- Create index on user_id for fast lookups of student by their user account
-- This is the primary foreign key and most common query pattern
CREATE INDEX IF NOT EXISTS idx_students_user_id ON students(user_id);

-- Create index on college_manager_id for college manager dashboard queries
-- College managers need to quickly find all their students
CREATE INDEX IF NOT EXISTS idx_students_college_manager_id ON students(college_manager_id);

-- Add comment to table explaining its purpose and critical fields
COMMENT ON TABLE students IS 'Student internship applications and profiles. Migrated from MongoDB Student collection. Includes rotation system and college manager approval workflow.';

-- Add critical comment to result_published_by_college explaining its importance
COMMENT ON COLUMN students.result_published_by_college IS 'CRITICAL VISIBILITY GATE: Controls whether student can see their final result. Phase 4 MUST respect this exactly - false means student cannot see result even if HR published it, true means student can see result. This implements the college manager approval requirement.';

-- Add comment explaining college manager workflow
COMMENT ON COLUMN students.college_manager_id IS 'Links student to their college manager account. Auto-populated during registration by matching college_name. Used for college manager dashboard to show their students.';

-- ============================================================================
-- END OF FILE
-- Students table created successfully with all rotation and college manager fields
-- Ready for data migration in Phase 3
-- Phase 4 routes MUST respect result_published_by_college visibility gate
-- ============================================================================
