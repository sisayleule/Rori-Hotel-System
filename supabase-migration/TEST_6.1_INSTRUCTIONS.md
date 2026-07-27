# Test 6.1: RLS Cross-Student Access Attempt

**Test Objective:** Verify that Row-Level Security (RLS) prevents students from accessing other students' private data.

**Risk Level:** CRITICAL - Security vulnerability if this fails

---

## Test Setup

We have two students in the system:
1. **Student A:** Test Non-College Student (tn@gmail.com) - User ID: `1572eabc-4e81-44cc-8e8d-e28a21626ac4`
2. **Student B:** Selam College Test Student (selamstudent@test.com) - Different User ID

**Test:** Student A tries to access Student B's data via API

---

## Method 1: Browser DevTools Test (User-Friendly)

### Step 1: Login as Student A
1. Go to: http://localhost:3000/login
2. Login with:
   - Email: `tn@gmail.com`
   - Password: (the password you used during registration)
3. You should see Student A's dashboard

### Step 2: Get Student B's ID
Run this in your terminal to get Student B's ID:
```bash
node scripts/get_student_ids.js
```

### Step 3: Attempt Unauthorized Access via Browser
1. **Open DevTools** (F12)
2. Go to **Console** tab
3. **Copy and paste** this code (I'll provide the actual ID after running the script):

```javascript
// Try to fetch Student B's data as Student A
fetch('http://localhost:3000/api/students/me', {
  headers: {
    'Authorization': 'Bearer ' + localStorage.getItem('token')
  }
})
.then(r => r.json())
.then(data => console.log('My data:', data));

// Now try to access Student B's data (SHOULD FAIL)
fetch('http://localhost:3000/api/students/STUDENT_B_ID_HERE', {
  headers: {
    'Authorization': 'Bearer ' + localStorage.getItem('token')
  }
})
.then(r => r.json())
.then(data => console.log('Attempted unauthorized access:', data))
.catch(err => console.log('Access blocked (GOOD):', err));
```

### Expected Results
- ✅ First fetch (own data) should succeed
- ✅ Second fetch (Student B's data) should fail with 403 Forbidden or empty result
- ❌ If Student A can see Student B's data = **CRITICAL SECURITY BUG**

---

## Method 2: Direct API Test (Alternative)

I'll create a script that tests this programmatically using the backend API directly.

---

## Test Scenarios

1. **Student Personal Data Access**
   - Student A tries to read Student B's profile → SHOULD FAIL
   - Student A reads own profile → SHOULD SUCCEED

2. **Student Results Access**
   - Student A tries to read Student B's results → SHOULD FAIL
   - Student A reads own results → SHOULD SUCCEED

3. **Student Journal Access**
   - Student A tries to read Student B's journal → SHOULD FAIL
   - Student A reads own journal → SHOULD SUCCEED

---

## What I'll Verify

After you attempt the browser test, I'll run a comprehensive script that checks:
1. RLS policies are enabled on all tables
2. Student-scoped tables have proper `user_id` filters
3. Direct database queries respect RLS
4. API endpoints enforce authorization

---

## PROCEED

**Choose one:**
- **Option A:** You perform the browser DevTools test (more hands-on)
- **Option B:** I run an automated script that simulates the attack (faster)

**Which option would you prefer?**
