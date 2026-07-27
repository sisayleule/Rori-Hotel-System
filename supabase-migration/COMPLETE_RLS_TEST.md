# 🧪 Complete the RLS Policy Test

## Current Status
✅ Live migration complete: 50 records migrated, 0 orphans  
✅ HR login test passed: `hr@rorihotel.com` / `hr123456` works  
🔄 Student RLS test pending: Need to reset test password first

---

## Step 1: Reset Test Student Password (in Supabase)

1. **Open Supabase SQL Editor**
   - Go to https://supabase.com/dashboard
   - Open your project
   - Click "SQL Editor" in left sidebar

2. **Run this query to find the student's UUID:**
   ```sql
   SELECT id, email, user_metadata->>'role' as role
   FROM auth.users 
   WHERE email = 'browser.test.student@gmail.com';
   ```

3. **Copy the UUID from the `id` column** (looks like: `02671af2-6434-4e02-8431-b9428171d16a`)

4. **Run this query to reset the password** (replace `<USER_ID>` with the UUID you copied):
   ```sql
   SELECT update_auth_password(
     'dba5544a-1669-46e7-80cf-16f0c831348c',
     '$2b$10$rKz5vYxH0mLqVPQKZGx5D.FwF3PxXBqY7Gj4LHqW5O.wEV6k8.K2e'
   );
   ```

5. **Verify the result** - should show success message

---

## Step 2: Run RLS Policy Test (in terminal)

1. **Open terminal in project directory**

2. **Run the test:**
   ```bash
   cd supabase-migration\scripts
   node test_rls_policies.js
   ```

---



## Expected Test Output

```
╔════════════════════════════════════════════════════════════════════╗
║           RLS POLICY VERIFICATION TEST                             ║
╚════════════════════════════════════════════════════════════════════╝

🔐 TEST 1: HR Login Authentication
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

   ✅ HR Login SUCCESSFUL
   User ID: 4ff4cb27-0593-46e6-9550-2836131692d8
   Email: hr@rorihotel.com
   Role: hr
   Session Token: eyJhbGciOiJFUzI1NiIsImtpZCI6Ijk4NWM3MWE1...

🎓 TEST 2: Student Login + RLS Policy Verification
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

   ✅ STEP 1: Student Login SUCCESSFUL
   User ID: 02671af2-6434-4e02-8431-b9428171d16a
   Email: browser.test.student@gmail.com
   Role: student

   🔍 STEP 2: Testing users table RLS (read own record)...
   ✅ SUCCESS: Can read own user record
      Full name: Browser Test Student
      Role: student

   🔍 STEP 3: Testing students table RLS (read own profile)...
   ✅ SUCCESS: Can read own student profile
      Student ID: 02671af2-6434-4e02-8431-b9428171d16a
      Status: approved
      Current Department: Front Office
      Start Date: 2026-06-30

   🔍 STEP 4: Testing journal_entries table RLS (read own journals)...
   ✅ SUCCESS: Can read own journal entries
      Found 1 journal entry(ies)
      [1] "Day 1 at Front Office" - 2026-07-22 (Front Office)

   🔍 STEP 5: Testing messages table RLS (read own messages)...
   ✅ SUCCESS: Can read own messages
      Found 2 message(s)
      [1] "Hello HR, this is a browser te..." (read)

   🔍 STEP 6: Testing students table RLS (DENY read other student)...
   ✅ CORRECT: RLS denied access to other students' profiles

╔════════════════════════════════════════════════════════════════════╗
║                    VERIFICATION COMPLETE                           ║
╚════════════════════════════════════════════════════════════════════╝
```

---

## What the Test Verifies

### ✅ Authentication
- Student can log in with migrated password
- Session token is generated correctly

### ✅ RLS Policies (Phase 2)
1. **Users table:** Student can read their own user record
2. **Students table:** Student can read their own student profile
3. **Journal entries table:** Student can read their own journal entries
4. **Messages table:** Student can read messages where they are sender OR receiver
5. **Security verification:** Student CANNOT read other students' profiles

### ✅ Data Integrity (Phase 3)
- Student record exists and is linked correctly
- Journal entry exists and is linked to student
- Messages exist and are linked to student
- All foreign keys resolved correctly

---

## If Test Passes ✅

**You'll see:**
- All 6 steps marked with ✅ SUCCESS or ✅ CORRECT
- Student can access their own data
- Student CANNOT access other students' data
- No error messages

**This confirms:**
- ✅ Phase 1 schema is correct
- ✅ Phase 2 RLS policies are working
- ✅ Phase 3 data migration is complete and correct
- ✅ Ready to proceed to Phase 4 (Backend API migration)

---

## If Test Fails ❌

**Paste the full error output and we'll debug together.**

Common issues:
- Student not found → Check email spelling in password reset query
- Login fails → Check bcrypt hash was applied correctly
- RLS denies access → Check if student record exists and is linked to auth user

---

## Test Credentials

After running password reset SQL:
```
Email: browser.test.student@gmail.com
Password: TestStudent2026!
```

---

**Ready? Run Step 1 in Supabase SQL Editor, then Step 2 in terminal.**
