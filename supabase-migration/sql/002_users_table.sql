-- ============================================================================
-- PHASE 1 STEP 2: USERS TABLE
-- ============================================================================
-- This file creates the users table which replaces the MongoDB User collection.
-- Corresponds to: rori-hotel/server/models/User.js
-- Primary changes from MongoDB:
-- 1. UUID primary key instead of MongoDB ObjectId
-- 2. password_hash column is TEMPORARY - Phase 2 moves to Supabase Auth
-- 3. Notifications object flattened to 5 boolean columns (flagged for Phase 4)
-- 4. All timestamps use proper timestamptz instead of Date objects
-- ============================================================================

-- Create users table with all fields from User model
CREATE TABLE IF NOT EXISTS users (
  -- Primary key: UUID replaces MongoDB ObjectId (_id)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Core user identity fields matching User model exactly
  full_name TEXT NOT NULL,                    -- User's full display name (required in User model)
  email TEXT NOT NULL UNIQUE,                 -- Login email, must be unique (unique index in User model)
  
  -- TEMPORARY authentication field - Phase 2 migration note
  -- This stores the bcrypt hash migrated from MongoDB
  -- Phase 2 will move authentication to Supabase Auth and this column becomes unused
  -- Do NOT use this for new authentications after Phase 2 - it's only for migrated users
  password_hash TEXT NOT NULL,                -- Bcrypt password hash from MongoDB (will be migrated to Supabase Auth in Phase 2)
  
  -- Role and permissions matching User model role enum
  role user_role NOT NULL,                    -- User role enum: student, hr, supervisor_*, college_manager
  
  -- College manager specific field (added in Phase 1 of college manager feature)
  -- Only populated for college_manager role users, empty string for all other roles
  college_name TEXT NOT NULL DEFAULT '',      -- College name for college_manager role (e.g., Hawassa Polytechnic College, Selam College)
  
  -- Profile customization fields matching User model
  profile_photo TEXT,                         -- Cloudinary URL or file path for user's avatar
  photo_locked BOOLEAN NOT NULL DEFAULT false, -- Settings feature: prevents profile photo changes when true
  
  -- User management and ban system fields (added in user management feature)
  -- Used by HR to ban problematic users - checked on login and every API request
  is_banned BOOLEAN NOT NULL DEFAULT false,   -- True if user account is banned by HR
  banned_at TIMESTAMPTZ,                      -- Timestamp when user was banned (null if never banned)
  banned_by UUID REFERENCES users(id),        -- HR user who banned this account (null if never banned)
  ban_reason TEXT,                            -- Explanation for why user was banned (null if never banned)
  
  -- FLATTENED NOTIFICATIONS PREFERENCES - IMPORTANT FOR PHASE 4
  -- Original MongoDB User model had nested notifications object:
  -- notifications: { emailNotifications: bool, messageAlerts: bool, ... }
  -- We deliberately flatten this to 5 separate boolean columns for Postgres best practices
  -- Phase 4 routes MUST handle this flattening when reading/writing notification preferences
  -- Frontend expects the old nested format, so Phase 4 must transform between flat DB and nested API response
  email_notifications BOOLEAN NOT NULL DEFAULT true,      -- Toggle for email notifications
  message_alerts BOOLEAN NOT NULL DEFAULT true,           -- Toggle for message notifications
  application_alerts BOOLEAN NOT NULL DEFAULT true,       -- Toggle for application status change notifications (student role)
  new_application_alerts BOOLEAN NOT NULL DEFAULT true,   -- Toggle for new student application notifications (hr role)
  score_alerts BOOLEAN NOT NULL DEFAULT true,             -- Toggle for score submission notifications (hr role)
  
  -- Automatic timestamp fields matching Mongoose timestamps: true option
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- Account creation timestamp (Mongoose createdAt)
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()   -- Last modification timestamp (Mongoose updatedAt) - auto-updated by trigger in 006_
);

-- Create index on email for fast login lookups
-- Matches the unique constraint but explicit index improves query performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Add comment to table explaining its purpose and migration notes
COMMENT ON TABLE users IS 'User accounts for all roles in the system. Migrated from MongoDB User collection. password_hash is TEMPORARY until Phase 2 Supabase Auth migration.';

-- Add comment to password_hash column emphasizing its temporary nature
COMMENT ON COLUMN users.password_hash IS 'TEMPORARY: Stores migrated bcrypt hashes. Phase 2 moves authentication to Supabase Auth. Do not use for new users after Phase 2.';

-- Add comment explaining the deliberate flattening of notifications object
COMMENT ON COLUMN users.email_notifications IS 'Part of flattened notifications preferences. Original MongoDB had nested notifications object. Phase 4 must transform between flat DB storage and nested API response format.';

-- ============================================================================
-- END OF FILE
-- Users table created successfully
-- Ready for data migration in Phase 3
-- Phase 2 will add RLS policies and migrate to Supabase Auth
-- Phase 4 routes must handle notifications flattening transformation
-- ============================================================================
