# Phase 2 RLS Policies - Execution Instructions

## Files to Run (In Order)

Execute these 8 files in the Supabase SQL Editor in **exact order**:

1. **001_enable_rls.sql** - Enable RLS on all 8 tables (locks all access)
2. **002_auth_strategy.sql** - Documentation only (no SQL execution)
3. **003_helper_functions.sql** - Create 3 helper functions for policies
4. **004_users_policies.sql** - Create 6 policies for users table
5. **005_students_policies.sql** - Create 9 policies for students table
6. **006_supervisor_scores_policies.sql** - Create 5 policies for supervisor_scores table
7. **007_final_results_policies.sql** - Create 5 policies for final_results table
8. **008_remaining_tables_policies.sql** - Create 15 policies for 4 remaining tables

## Execution Steps

1. Go to Supabase Dashboard: https://supabase.com/dashboard/project/lgkhqoaonpdpqwfzibdi
2. Click **SQL Editor** in left sidebar
3. Execute files 001 through 008 in order (copy/paste each file's contents)
4. After all 8 files executed, run **009_verification.sql** to verify

## What Each File Does

### 001_enable_rls.sql
- Enables Row Level Security on all 8 tables
- After this, all tables are **FULLY LOCKED** (no access until policies added)
- This is intentional and safe - no app connected yet

### 002_auth_strategy.sql
- **Documentation only** - explains the auth.users ↔ public.users linking strategy
- No SQL commands executed
- Explains how auth.uid() will match public.users.id

### 003_helper_functions.sql
- Creates `current_user_role()` - returns role of authenticated user
- Creates `current_user_college_name()` - returns college of authenticated college manager
- Creates `is_supervisor_for_department()` - checks if user supervises a department
- These functions are used in all subsequent policies

### 004_users_policies.sql
- 6 policies for users table
- Replaces Express protect middleware + requireRole checks
- Users read/update own record, HR reads/updates all, college managers read their students

### 005_students_policies.sql
- 9 policies for students table
- Most complex table - handles student, HR, supervisor, and college manager access
- **CRITICAL:** College managers can only update result publication fields

### 006_supervisor_scores_policies.sql
- 5 policies for supervisor_scores table
- Students read own scores, HR reads all, supervisors create/update their department's scores
- Uses `is_supervisor_for_department()` helper to match supervisor role to department

### 007_final_results_policies.sql
- 5 policies for final_results table
- **CRITICAL VISIBILITY LOGIC:** Students see results only if:
  - HR published (published_at NOT NULL), AND
  - For college students: result_published_by_college = true
- This implements the college manager approval gate

### 008_remaining_tables_policies.sql
- 15 policies across 4 tables:
  - student_feedback (3 policies) - students insert/read own, HR reads all
  - messages (3 policies) - participants read, sender inserts, receiver updates
  - notifications (4 policies) - users read/update/delete own, system inserts
  - journal_entries (5 policies) - students CRUD own, HR reads all

## After Execution: Verification

Run **009_verification.sql** to confirm:

### Expected Results:

**Query 1: RLS Status**
- ✅ All 8 tables show "RLS ENABLED"

**Query 2: All Policies List**
- ✅ 40 policies total across 8 tables

**Query 3: Policy Count Per Table**
- ✅ Every table has at least one policy (no locked tables)
- users: 6 policies
- students: 9 policies
- supervisor_scores: 5 policies
- final_results: 5 policies
- student_feedback: 3 policies
- messages: 3 policies
- notifications: 4 policies
- journal_entries: 5 policies

**Query 4: Helper Functions**
- ✅ 3 functions exist: current_user_role, current_user_college_name, is_supervisor_for_department

**Query 5: Operations Coverage**
- ✅ Each table has appropriate SELECT/INSERT/UPDATE/DELETE policies

**Query 6: Column References**
- ✅ All policy column references match Phase 1 schema

**Query 7: Summary Status**
- ✅ "PHASE 2 COMPLETE"

## Policy Mapping to Express Middleware

All policies replace specific Express middleware checks:

| Express Middleware | RLS Policy Equivalent |
|-------------------|----------------------|
| `protect` | `auth.uid()` check |
| `requireRole('hr')` | `current_user_role() = 'hr'` |
| `requireRole('student')` | `current_user_role() = 'student'` |
| `requireRole('supervisor_*')` | `current_user_role() IN (...)` or `is_supervisor_for_department()` |
| `requireRole('college_manager')` | `current_user_role() = 'college_manager'` |
| `req.user.id === userId` | `id = auth.uid()` or `user_id = auth.uid()` |

## Critical Policies to Understand

### College Manager Restricted Update (students table)
Policy: `students_update_college_publish_fields`
- College managers can update students from their college
- **BUT:** Phase 4 routes MUST enforce they only update 2 fields:
  - `result_published_by_college`
  - `college_published_at`
- RLS cannot restrict which columns, only which rows
- This is a **Phase 4 route responsibility**

### Student Result Visibility (final_results table)
Policy: `final_results_read_own_published`
- Students see results only if:
  1. `published_at IS NOT NULL` (HR published)
  2. AND (no college OR `result_published_by_college = true`)
- This is the **CRITICAL GATE** for college approval workflow
- Phase 4 routes must respect this logic

### Notifications Insert (notifications table)
Policy: `notifications_insert_system`
- Allows all inserts (WITH CHECK = true)
- **Safe because:** Only backend with service role key will insert
- Regular authenticated users won't use this - only Phase 4 server-side code

## Important Notes

### Auth Linking Strategy
- Phase 2 writes policies **assuming** auth.users.id = public.users.id linking exists
- This linking is established in **Phase 3** during data migration
- Policies will work correctly once Phase 3 completes the linking

### Service Role vs User Auth
- Policies apply to **authenticated user requests** (anon key with JWT)
- **Service role key bypasses RLS** - used for:
  - Phase 3 data migration
  - Phase 4 server-side operations (creating notifications, etc.)

### password_hash Column
- `users.password_hash` is **TEMPORARY** (marked in Phase 1)
- Stores migrated bcrypt hashes from MongoDB
- Phase 3 creates Supabase Auth users from these hashes
- After Phase 6, authentication goes through Supabase Auth (auth.users)
- This column can be dropped in future cleanup

## Verification Checklist

- [ ] All 8 policy files executed without errors
- [ ] Query 1: All 8 tables have RLS enabled
- [ ] Query 2: 40 policies listed
- [ ] Query 3: All 8 tables have policies (none locked)
- [ ] Query 4: 3 helper functions exist
- [ ] Query 7: Status = "PHASE 2 COMPLETE"
- [ ] Zero files touched in rori-hotel/server
- [ ] Zero files touched in rori-hotel/client

## Next Steps

After verification passes:
- ✅ Phase 2 Complete - RLS + Policies configured
- ⏭️ Ready for Phase 3 - Data migration from MongoDB to Supabase

---

**Phase:** 2 (RLS + Auth)  
**Files:** 9 (8 execution + 1 verification)  
**Total Policies:** 40  
**Helper Functions:** 3  
**Status:** Ready for Supabase Execution
