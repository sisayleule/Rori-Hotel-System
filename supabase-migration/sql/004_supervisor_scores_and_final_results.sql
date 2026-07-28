-- ============================================================================
-- PHASE 1 STEP 4: SUPERVISOR SCORES AND FINAL RESULTS TABLES
-- ============================================================================
-- This file creates two related tables:
-- 1. supervisor_scores - replaces MongoDB SupervisorScore collection
-- 2. final_results - replaces MongoDB FinalResult collection
-- Includes automatic score calculation trigger replacing Mongoose pre-save hook
-- ============================================================================

-- ============================================================================
-- TABLE: supervisor_scores
-- Corresponds to: rori-hotel/server/models/SupervisorScore.js
-- Stores the 4 sub-scores (technical, communication, teamwork, professionalism)
-- and auto-calculates the average score using a trigger function
-- ============================================================================

CREATE TABLE IF NOT EXISTS supervisor_scores (
  -- Primary key: UUID replaces MongoDB ObjectId (_id)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Foreign keys linking to student and supervisor
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,  -- Student being scored (cascade delete scores when student deleted)
  supervisor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- Supervisor who submitted score (cascade delete scores when supervisor deleted)
  
  -- Department where this score was given
  -- Matches the supervisor's department (e.g., supervisor_fo scores for Front Office)
  department department_name NOT NULL,        -- Department being scored (must match one of 4 hotel departments)
  
  -- The 4 sub-score fields (each 0-100)
  -- These are the detailed scoring criteria supervisors rate students on
  technical_skills INTEGER NOT NULL CHECK (technical_skills >= 0 AND technical_skills <= 100),      -- Job-specific technical competency (0-100)
  communication INTEGER NOT NULL CHECK (communication >= 0 AND communication <= 100),                -- Communication and interpersonal skills (0-100)
  teamwork INTEGER NOT NULL CHECK (teamwork >= 0 AND teamwork <= 100),                              -- Team collaboration ability (0-100)
  professionalism INTEGER NOT NULL CHECK (professionalism >= 0 AND professionalism <= 100),         -- Professional conduct and attitude (0-100)
  
  -- Calculated overall score field (auto-computed by trigger)
  -- This replaces the Mongoose pre-save hook that calculated score in MongoDB
  -- Automatically updated whenever any of the 4 sub-scores change
  -- Formula: (technical_skills + communication + teamwork + professionalism) / 4
  score NUMERIC(5,2) NOT NULL DEFAULT 0,      -- Average of 4 sub-scores (auto-calculated by trigger, stored as decimal with 2 decimal places)
  
  -- Submission timestamp
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- When supervisor submitted this score
  
  -- Automatic timestamp fields matching Mongoose timestamps: true option
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),    -- Record creation timestamp (Mongoose createdAt)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()     -- Last modification timestamp (Mongoose updatedAt) - auto-updated by trigger in 006_
);

-- Create index on student_id for fast lookups of all scores for a student
CREATE INDEX IF NOT EXISTS idx_supervisor_scores_student_id ON supervisor_scores(student_id);

-- Create index on supervisor_id for supervisor dashboard queries
CREATE INDEX IF NOT EXISTS idx_supervisor_scores_supervisor_id ON supervisor_scores(supervisor_id);

-- Add table comment explaining auto-calculation
COMMENT ON TABLE supervisor_scores IS 'Supervisor scores for students. Migrated from MongoDB SupervisorScore collection. Score field is auto-calculated from 4 sub-scores by trigger function, replacing Mongoose pre-save hook.';

-- Add comment to score column explaining it's auto-calculated
COMMENT ON COLUMN supervisor_scores.score IS 'AUTO-CALCULATED: Average of technical_skills, communication, teamwork, and professionalism. Updated automatically by calculate_supervisor_score() trigger. Do not set manually.';

-- ============================================================================
-- TRIGGER FUNCTION: calculate_supervisor_score()
-- Replaces: Mongoose pre-save hook in rori-hotel/server/models/SupervisorScore.js
-- Automatically calculates the average score from 4 sub-scores on INSERT or UPDATE
-- This ensures score is always accurate and matches the Mongoose behavior exactly
-- ============================================================================

CREATE OR REPLACE FUNCTION calculate_supervisor_score()
RETURNS TRIGGER AS $$
BEGIN
  -- Calculate average of the 4 sub-score fields
  -- Formula: (technical_skills + communication + teamwork + professionalism) / 4.0
  -- Result stored as NUMERIC(5,2) for 2 decimal places (e.g., 85.50)
  NEW.score := (
    NEW.technical_skills + 
    NEW.communication + 
    NEW.teamwork + 
    NEW.professionalism
  ) / 4.0;
  
  -- Return the modified NEW row with updated score
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach trigger to supervisor_scores table
-- Fires BEFORE INSERT OR UPDATE to calculate score before row is saved
-- This matches the Mongoose pre-save hook behavior exactly
CREATE TRIGGER trigger_calculate_supervisor_score
  BEFORE INSERT OR UPDATE ON supervisor_scores
  FOR EACH ROW
  EXECUTE FUNCTION calculate_supervisor_score();

-- ============================================================================
-- TABLE: final_results
-- Corresponds to: rori-hotel/server/models/FinalResult.js
-- Stores the aggregated final results, certificate, and rich feedback data
-- ============================================================================

CREATE TABLE IF NOT EXISTS final_results (
  -- Primary key: UUID replaces MongoDB ObjectId (_id)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Foreign key to student (required)
  -- One-to-one relationship: each student has at most one final result record
  student_id UUID NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE,  -- Student this result belongs to (unique ensures one result per student)
  
  -- Department scores object stored as JSONB
  -- Original MongoDB structure: { front_office: 85, housekeeping: 90, kitchen: 88, fb_service: 92 }
  -- We preserve this as JSONB because it's a dynamic object with department names as keys
  -- JSONB provides flexibility and matches the original untyped structure
  scores JSONB NOT NULL DEFAULT '{}',         -- Department scores as JSON object (e.g., {"front_office": 85, "housekeeping": 90})
  
  -- Aggregate score fields calculated from department scores
  total_score NUMERIC(6,2) NOT NULL DEFAULT 0,     -- Sum of all department scores
  average_score NUMERIC(5,2) NOT NULL DEFAULT 0,   -- Average of all department scores (used for certificate)
  
  -- Certificate generation fields
  certificate_path TEXT,                      -- Cloudinary URL or file path for generated certificate PDF
  certificate_generated BOOLEAN NOT NULL DEFAULT false,  -- True if certificate PDF has been generated
  
  -- Department feedback array stored as JSONB
  -- Original MongoDB structure: array of untyped objects with flexible schema
  -- Example: [{ department: "Front Office", feedback: "Excellent work", rating: 5 }]
  -- We use JSONB because the feedback structure is not rigidly defined in the original model
  department_feedback JSONB NOT NULL DEFAULT '[]',  -- Array of department feedback objects as JSON (flexible schema)
  
  -- Badges array stored as JSONB
  -- Original MongoDB structure: array of badge names or objects (untyped)
  -- Example: ["Best Performer", "Team Player", "Outstanding Service"]
  -- We use JSONB to preserve the flexibility of the original untyped array
  badges JSONB NOT NULL DEFAULT '[]',         -- Array of achievement badges as JSON (flexible schema)
  
  -- Publication timestamp
  -- Set when HR publishes the result (makes it visible to college manager)
  published_at TIMESTAMPTZ,                   -- When HR published this result (null until published)
  
  -- Automatic timestamp fields matching Mongoose timestamps: true option
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- Record creation timestamp (Mongoose createdAt)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()   -- Last modification timestamp (Mongoose updatedAt) - auto-updated by trigger in 006_
);

-- Create index on student_id for fast result lookups by student
-- Although student_id is unique, explicit index improves query performance
CREATE INDEX IF NOT EXISTS idx_final_results_student_id ON final_results(student_id);

-- Add table comment explaining JSONB usage
COMMENT ON TABLE final_results IS 'Final aggregated results for students. Migrated from MongoDB FinalResult collection. Uses JSONB for scores, department_feedback, and badges to preserve original flexible/untyped structure.';

-- Add comment explaining why scores is JSONB
COMMENT ON COLUMN final_results.scores IS 'JSONB storage for department scores object. Original MongoDB had untyped object with department names as keys (e.g., {front_office: 85}). JSONB preserves this flexibility.';

-- Add comment explaining why department_feedback is JSONB
COMMENT ON COLUMN final_results.department_feedback IS 'JSONB storage for feedback array. Original MongoDB had untyped array with flexible feedback object schema. JSONB preserves this flexibility.';

-- Add comment explaining why badges is JSONB
COMMENT ON COLUMN final_results.badges IS 'JSONB storage for badges array. Original MongoDB had untyped array of badge names/objects. JSONB preserves this flexibility.';

-- ============================================================================
-- END OF FILE
-- supervisor_scores and final_results tables created successfully
-- Auto-calculation trigger matches Mongoose pre-save hook behavior exactly
-- JSONB fields preserve original MongoDB flexibility for untyped collections
-- Ready for data migration in Phase 3
-- ============================================================================
