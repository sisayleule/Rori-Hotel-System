# Phase 1 SQL Schema Files - Execution Instructions

## Files to Run (In Order)

Execute these 6 files in the Supabase SQL Editor in **exact order**:

1. **001_extensions_and_enums.sql** - Enable pgcrypto, create 6 enum types
2. **002_users_table.sql** - Create users table with 24 columns
3. **003_students_table.sql** - Create students table with 20 columns
4. **004_supervisor_scores_and_final_results.sql** - Create 2 tables + auto-calculation trigger
5. **005_feedback_messages_notifications_journal.sql** - Create 4 remaining tables
6. **006_updated_at_trigger.sql** - Create reusable trigger for 4 tables

## How to Execute in Supabase

### Method 1: Copy-Paste Each File
1. Go to Supabase Dashboard: https://supabase.com/dashboard
2. Select your project: `lgkhqoaonpdpqwfzibdi`
3. Click **SQL Editor** in left sidebar
4. Click **New Query**
5. Copy contents of `001_extensions_and_enums.sql`
6. Paste into SQL Editor
7. Click **Run** (or press Ctrl+Enter)
8. Wait for success message
9. Repeat for files 002 through 006 in order

### Method 2: Use Supabase CLI (if installed)
```bash
supabase db reset
# Then paste each file's contents
```

## After Execution: Verification

After running all 6 files, execute **VERIFICATION_QUERIES.sql** to confirm:

### Expected Results:

**Query 1: Tables Created**
- ✅ 8 tables: users, students, supervisor_scores, final_results, student_feedback, messages, notifications, journal_entries

**Query 2: Enums Created**
- ✅ 6 enums: user_role, student_status, department_name, feedback_type, notification_type, journal_mood

**Query 3-10: Column Lists**
- ✅ Each table has all expected columns with correct types

**Test 1: Score Auto-Calculation**
- ✅ Inserting scores (80, 90, 70, 100) auto-calculates to 85.0

**Test 2: Updated_at Trigger**
- ✅ Updating a user row automatically updates the updated_at timestamp

## Verification Checklist

- [ ] All 6 SQL files executed without errors
- [ ] Query 1 shows 8 tables exist
- [ ] Query 2 shows 6 enums with correct values
- [ ] Queries 3-10 show all expected columns
- [ ] Test 1 shows score = 85.0 (PASS)
- [ ] Test 2 shows updated_at changed (PASS)
- [ ] Zero files touched in rori-hotel/server
- [ ] Zero files touched in rori-hotel/client

## Tables Created

| Table Name | Rows | Purpose |
|------------|------|---------|
| users | 0 | User accounts (all roles) |
| students | 0 | Student profiles and applications |
| supervisor_scores | 0 | Supervisor scores with 4 sub-scores |
| final_results | 0 | Final aggregated results |
| student_feedback | 0 | Student feedback submissions |
| messages | 0 | Direct messages between users |
| notifications | 0 | System notifications |
| journal_entries | 0 | Student daily reflections |

## Important Notes

### Notifications Flattening
The `users` table has 5 separate boolean columns (`email_notifications`, `message_alerts`, etc.) instead of a nested `notifications` object. **Phase 4 routes must transform between flat DB storage and nested API responses.**

### Result Visibility Gate
The `students.result_published_by_college` column is **CRITICAL**. It controls whether students can see their results. Phase 4 must respect this exactly.

### Date Type Change
The `journal_entries.entry_date` column is now a proper `DATE` type (was string in MongoDB). **Phase 4 routes must parse string dates from frontend and format back to strings in responses.**

### Password Hash Temporary
The `users.password_hash` column is **TEMPORARY**. Phase 2 will migrate to Supabase Auth. This just holds the migrated bcrypt hashes.

### JSONB Fields
Three fields use JSONB to preserve original MongoDB flexibility:
- `final_results.scores` - department scores object
- `final_results.department_feedback` - feedback array
- `final_results.badges` - badges array

## Next Steps

After verification passes:
- ✅ Phase 1 Complete - Schema foundation created
- ⏭️ Ready for Phase 2 - RLS policies and Supabase Auth migration

---

**Schema Version:** 1.0  
**Created:** 2026-07-22  
**Total Tables:** 8  
**Total Columns:** ~120  
**Status:** Ready for Data Migration (Phase 3)
