# Password Migration Test Instructions

## BEFORE RUNNING THE TEST SCRIPT

You need to create a helper SQL function in Supabase first.

### Step 1: Go to Supabase SQL Editor

1. Go to: https://supabase.com/dashboard/project/lgkhqoaonpdpqwfzibdi
2. Click **SQL Editor** in the left sidebar
3. Click **New Query**

### Step 2: Run the SQL Function

Copy and paste the contents of `update_auth_password.sql` into the SQL Editor and run it.

Or copy this directly:

```sql
CREATE OR REPLACE FUNCTION update_auth_password(
  user_id uuid,
  bcrypt_hash text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE auth.users
  SET encrypted_password = bcrypt_hash
  WHERE id = user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION update_auth_password(uuid, text) TO service_role;
```

### Step 3: Run the Test Script

After the SQL function is created, run:

```bash
cd supabase-migration/scripts
node 000_test_single_user.js
```

## What the Test Does

1. Reads the MongoDB backup to find `poly@hawassacollege.edu.et`
2. Creates a Supabase Auth user with a temporary random password
3. Replaces the temporary password with the real bcrypt hash from MongoDB using the SQL function
4. Tests login with the real password (`college123`)
5. Shows the full login response including session token
6. Cleans up the test data

## Expected Result

If successful, you'll see:

```
✅ LOGIN SUCCESSFUL!

📊 LOGIN RESPONSE:
   User ID: [uuid]
   Email: poly@hawassacollege.edu.et
   Session:
      Access Token: [token]...
      Refresh Token: [token]...
      Token Type: Bearer
      Expires In: 3600 seconds

✅ TEST PASSED!
   Password migration strategy confirmed
   Ready to proceed with full migration!
```

This proves the bcrypt hash migration works correctly.
