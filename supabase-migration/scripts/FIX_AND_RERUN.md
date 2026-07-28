# Fix Student Feedback Schema & Complete Migration

## Step 1: Fix Schema (Run in Supabase SQL Editor)

**File:** `scripts/FIX_STUDENT_FEEDBACK_SCHEMA.sql`

```sql
ALTER TABLE student_feedback 
ALTER COLUMN target_department DROP NOT NULL;

-- Verify the change
SELECT 
  column_name,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'student_feedback'
  AND column_name = 'target_department';
```

**Expected Result:** `is_nullable` should be `YES`

---

## Step 2: Re-run Migration (Terminal)

```bash
cd supabase-migration\scripts
node 002_migrate_data_fixed.js
```

**Expected Output:**
```
💬 STEP 5: Migrating student feedback...
   Found 2 student feedbacks in MongoDB backup
   ✓ Migrated: Front Office feedback (complaint)
   ✓ Migrated: NULL feedback (recommendation)
   
   Summary: 2/2 migrated, 0 skipped, 0 errors
```

---

## Step 3: Verify 2/2 Records Exist (Run in Supabase SQL Editor)

```sql
SELECT 
  id,
  target_department,
  feedback_type,
  LEFT(message, 30) as message_preview
FROM student_feedback
ORDER BY created_at;
```

**Expected Result:** 2 rows
- Row 1: `target_department = 'Front Office'`, `feedback_type = 'complaint'`
- Row 2: `target_department = NULL`, `feedback_type = 'recommendation'`

---

## Step 4: RLS Test - Password Reset (Run in Supabase SQL Editor)

**Find student UUID:**
```sql
SELECT id, email 
FROM auth.users 
WHERE email = 'browser.test.student@gmail.com';
```

**Reset password (replace <USER_ID> with UUID from above):**
```sql
SELECT update_auth_password(
  '<USER_ID>',
  '$2b$10$rKz5vYxH0mLqVPQKZGx5D.FwF3PxXBqY7Gj4LHqW5O.wEV6k8.K2e'
);
```

**New credentials:**
- Email: `browser.test.student@gmail.com`
- Password: `TestStudent2026!`

---

## Step 5: RLS Test - Run Verification (Terminal)

```bash
cd supabase-migration\scripts
node test_rls_policies.js
```

**Expected: All 6 tests pass ✅**

---

**Ready to execute Steps 1-5 in sequence.**
