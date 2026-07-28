# Test 6.2: Banned User Login Block

**Test Objective:** Verify that banned users cannot login and see appropriate error message

**Risk Level:** HIGH - User account security

---

## Test Setup

We'll ban one of the test students and verify they cannot login.

**Test Student:** Test Non-College Student (tn@gmail.com)

---

## Step 1: Ban the User (HR Action)

### Action for YOU:

1. **Login as HR**
   - Email: `hr@rorihotel.com`
   - Password: `HRManager2026!`

2. **Navigate to Applications**
   - Click "Applications" in sidebar
   - Find "Test Non-College Student" (tn@gmail.com)
   - Click to open details

3. **Ban the Student**
   - Look for a "Ban" button (might be in a dropdown or actions menu)
   - Click "Ban"
   - If prompted for a reason, enter: "Test ban for security verification"
   - Confirm the ban

4. **Verify Ban Status**
   - Student should show as "banned" status
   - Or there should be a ban indicator

**Tell me:**
- ✅ Did you find the ban button?
- ✅ Did the ban succeed?
- ✅ What does the student status show now?

---

## Step 2: Attempt Login as Banned User

### Action for YOU:

1. **Logout** from HR account

2. **Go to Login Page**
   - Navigate to: http://localhost:3000/login

3. **Try to Login as Banned User**
   - Email: `tn@gmail.com`
   - Password: (the password you used during registration)
   - Click "Login"

### Expected Results

**❌ Login should FAIL with:**
- Status code: 403 Forbidden
- Error message: "Your account has been banned. Please contact HR for more information."
- Should NOT get a valid token
- Should NOT be able to access any pages

**✅ If any of these fail:**
- User can login → **CRITICAL SECURITY BUG**
- No ban message shown → **USER EXPERIENCE BUG**
- User gets token but API blocks requests → **ACCEPTABLE but not ideal**

**Tell me EXACTLY what happens:**
- What error message do you see?
- Can you access the dashboard?
- What is the exact response?

---

## Step 3: Verify Ban Metadata

After you attempt login, I'll run a script to verify:
1. ✅ `is_banned` flag set to `true` in database
2. ✅ `banned_at` timestamp recorded
3. ✅ `ban_reason` stored correctly
4. ✅ Login endpoint returns 403
5. ✅ Banned user's JWT tokens are rejected

---

## PROCEED NOW

**Please complete Steps 1 and 2 and tell me the results!**
