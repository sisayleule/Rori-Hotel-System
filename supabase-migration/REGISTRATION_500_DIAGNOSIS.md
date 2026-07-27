# Registration 500 Error - Complete Diagnosis

## Summary
**POST /api/auth/register** is returning 500 Internal Server Error for new student registrations.

## Steps Taken (As Requested)

### 1. Port Check
```powershell
Get-NetTCPConnection -LocalPort 5001
```
**Result:** ✅ Exactly ONE process (PID 15848) listening on port 5001 - No port conflicts

### 2. Error Logging Check
**File:** `supabase-migration/routes/auth.js` lines 310-320  
**Result:** ✅ Comprehensive error logging already in place

### 3. Server Terminal Stack Trace

**Complete raw error from backend (process 13):**
```
Registration started for email: selu@gmail.com
User insert failed: {
  code: '42501',
  details: null,
  hint: null,
  message: 'new row violates row-level security policy for table "users"'
}
POST /api/auth/register 500 4882.623 ms - 33
```

## Root Cause Analysis

### Error Code 42501
PostgreSQL error code **42501** = `insufficient_privilege`

### Specific Error
```
new row violates row-level security policy for table "users"
```

### What This Means
1. The `public.users` table has **Row-Level Security (RLS) enabled**
2. The table has policies for SELECT, UPDATE, DELETE operations
3. The table has **NO INSERT policy** defined
4. When registration tries to `INSERT` into `users` table, RLS blocks it

### Why Service Role Key Doesn't Help
The Supabase JavaScript client's `.from().insert()` method **still respects RLS policies** even when using the service role key. The service role key bypasses RLS for **admin operations** but not for the standard client methods.

## The Fix

### File: `supabase-migration/policies/004_users_policies.sql`
**Lines 89-93 (the comment that explains why there's no INSERT policy):**
```sql
-- NO INSERT POLICY FOR USERS
-- User creation happens through Supabase Auth signup, not direct INSERT
-- Phase 3 migration script will use service role key which bypasses RLS
-- Phase 4 new user registration will use Supabase Auth API (also bypasses RLS)
```

**The Problem:** The comment is wrong - the registration code DOES use direct INSERT (auth.js line 153)

### Solution: Add INSERT Policy

**SQL to run in Supabase SQL Editor:**
```sql
DROP POLICY IF EXISTS users_insert_registration ON public.users;

CREATE POLICY users_insert_registration ON public.users
  FOR INSERT
  WITH CHECK (
    auth.uid() IS NULL OR id = auth.uid()
  );
```

**What this policy does:**
- Allows unauthenticated INSERT (auth.uid() IS NULL) for new registrations
- Also allows authenticated users to insert their own record (id = auth.uid())
- This is safe because:
  - Registration route validates all inputs
  - Registration route creates Supabase Auth user first (line 126-136)
  - Registration route only creates role='student' users
  - Rate limiting prevents abuse (line 32-37)

## How to Apply the Fix

### Option 1: Supabase Dashboard (Recommended - Fastest)
1. Go to your Supabase Dashboard
2. Click **SQL Editor** in the left sidebar
3. Copy the contents of `FIX_REGISTRATION_RLS.sql`
4. Paste and click **Run**
5. Verify the policy appears in the output

### Option 2: Command Line (If you have psql)
```bash
psql "postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres" -f FIX_REGISTRATION_RLS.sql
```

## Testing After Fix

Try registration again with:
- **Full Name:** selu
- **Email:** selu@gmail.com  
- **Password:** (any password)
- **College:** Hawassa Polytechnic College

**Expected result:** 201 Created with message "registration successful please wait for HR approval"

## Why This Happened

The migration assumed that using the service role key would bypass RLS for ALL operations, but:
1. The Supabase JS client still enforces RLS for `.from().insert()` calls
2. The original MongoDB version had no RLS, so direct inserts always worked
3. The migration added RLS but forgot to add an INSERT policy for the registration flow

## Files Referenced

- `supabase-migration/routes/auth.js` - Registration route (lines 79-323)
- `supabase-migration/policies/004_users_policies.sql` - Users RLS policies
- `supabase-migration/routes/utils/supabaseClient.js` - Supabase client config
- `supabase-migration/FIX_REGISTRATION_RLS.sql` - The fix SQL script

## Prevention

Update `004_users_policies.sql` to include the INSERT policy permanently:
- Add the INSERT policy after line 88
- Update the comment to reflect that registration uses direct INSERT
- This prevents the issue from recurring if policies are reapplied
