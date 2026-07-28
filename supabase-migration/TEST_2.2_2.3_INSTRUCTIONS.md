# Tests 2.2 + 2.3: Full Dual-Gate Publish Cycle

**Tests:** 2.2 (College Manager Approval) + 2.3 (HR Final Approval)  
**Student:** Selam College Test Student (selamstudent@test.com)  
**Objective:** Verify complete dual-gate workflow from registration → college manager approval → HR approval → student active

---

## Test Flow

```
Student Registration (DONE ✅)
    ↓
College Manager Reviews & Approves (Test 2.2)
    ↓
HR Reviews & Approves (Test 2.3)
    ↓
Student Status = 'approved', Assigned to Department 1
```

---

## TEST 2.2: College Manager Approval

### Step 1: Login as College Manager

1. **Logout** current user (if logged in)
2. Go to: **http://localhost:3000/login**
3. Login with:
   - Email: `manager@selamcollege.edu.et`
   - Password: `SelamManager2026!`

### Step 2: View Student List

1. Navigate to **"My Students"** in the sidebar
2. **Expected:** You should see "Selam College Test Student" in the list
3. **Status should be:** "pending"
4. Click on the student to view details

### Step 3: Approve Student

1. On the student detail page, find the **"Approve"** or **"Publish to HR"** button
2. Click the button to approve and send to HR
3. **Expected result:**
   - Success message appears
   - Student moves to "approved" or "published to HR" status
   - HR receives notification

### Step 4: Verify

**Tell me:**
- ✅ Did you see the student in the college manager's list?
- ✅ What was the initial status?
- ✅ Did the approval button work?
- ✅ What message did you see after clicking approve?

---

## TEST 2.3: HR Final Approval

### Step 1: Login as HR

1. **Logout** from college manager account
2. Go to: **http://localhost:3000/login**
3. Login with:
   - Email: `hr@rorihotel.com`
   - Password: `HRManager2026!`

### Step 2: View Applications

1. Navigate to **"Applications"** in the sidebar
2. **Expected:** You should see "Selam College Test Student"
3. **Status should show:** Some indication of college manager approval
4. Click on the student to view details

### Step 3: Check College Manager Approval Status

1. On the student detail page, look for:
   - College manager approval indicator
   - Any approval metadata (who approved, when)
   - Current status

### Step 4: Approve Application

1. Find the **"Approve"** button (should only work if college manager already approved)
2. Select **Department 1** (e.g., "Front Office" or "F&B Service")
3. Click **Approve**
4. **Expected result:**
   - Student status changes to "approved"
   - Student assigned to selected department
   - Student's `current_department` is set to department 1
   - Supervisor for that department receives notification

### Step 5: Verify Final State

**Tell me:**
- ✅ Did you see college manager approval indicator?
- ✅ Could you approve the student?
- ✅ What department did you assign?
- ✅ What is the final student status?

---

## Verification Script

After completing both tests, I'll run:

```bash
node scripts/verify_test_2.2_2.3.js
```

This will verify:
- Student status is 'approved'
- College manager approval recorded
- HR approval recorded
- Student assigned to department 1
- Supervisor notified
- Correct timestamps on all actions

---

## PROCEED NOW

Please execute Test 2.2 (College Manager Login → Approve) and tell me the results!
