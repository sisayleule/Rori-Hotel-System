# Supervisor Notification Feature

**Date:** July 25, 2026  
**Status:** ✅ Implemented  
**Feature:** Automatic supervisor notifications when students are assigned to their department

---

## Problem Statement

When HR assigns a student to a department (either during initial approval or department rotation), supervisors were not being notified. They had to manually check their dashboard to discover new students.

---

## Solution Implemented

### 1. Supervisor Gets Notified on Initial Assignment

**Route:** `PUT /api/applications/:id/approve` (applications.js, line 158-172)

When HR approves a student and assigns them to their first department:
- ✅ Student receives "Internship Approved" notification (existing)
- ✅ **Supervisor of that department receives "New Student Assigned" notification (NEW)**

**Implementation:**
```javascript
// Map department name to supervisor role
const supervisorRoleMap = {
  'Front Office': 'supervisor_fo',
  'Housekeeping': 'supervisor_hk',
  'Kitchen': 'supervisor_kt',
  'F&B Service': 'supervisor_fb'
};

const supervisorRole = supervisorRoleMap[currentDepartment];
if (supervisorRole) {
  await notifyAllWithRole(
    supervisorRole,
    'New Student Assigned',
    `${student.userId.full_name} has been assigned to your department (${currentDepartment}).`,
    '/scores/my-students',
    'application'
  );
}
```

**Notification Details:**
- **Title:** "New Student Assigned"
- **Message:** "[Student Name] has been assigned to your department ([Department Name])."
- **Link:** `/scores/my-students` (takes supervisor directly to student list)
- **Type:** `application`
- **Recipients:** All users with matching supervisor role (e.g., `supervisor_hk` for Housekeeping)

---

### 2. Supervisor Gets Notified on Department Rotation

**Route:** `PUT /api/applications/:id/next-department` (applications.js, line 366-391)

When HR moves a student to the next department in their rotation:
- ✅ Student receives "Department Rotation Update" notification (existing)
- ✅ **Supervisor of the NEW department receives "New Student in Department" notification (NEW)**

**Implementation:**
```javascript
// Map department name to supervisor role
const supervisorRoleMap = {
  'Front Office': 'supervisor_fo',
  'Housekeeping': 'supervisor_hk',
  'Kitchen': 'supervisor_kt',
  'F&B Service': 'supervisor_fb'
};

const supervisorRole = supervisorRoleMap[nextDepartment];
if (supervisorRole) {
  // Get student name for notification
  const { data: userData } = await supabase
    .from('users')
    .select('full_name')
    .eq('id', student.user_id)
    .single();
  
  const studentName = userData?.full_name || 'A student';
  
  await notifyAllWithRole(
    supervisorRole,
    'New Student in Department',
    `${studentName} has rotated into your department (${nextDepartment}).`,
    '/scores/my-students',
    'rotation'
  );
}
```

**Notification Details:**
- **Title:** "New Student in Department"
- **Message:** "[Student Name] has rotated into your department ([Department Name])."
- **Link:** `/scores/my-students` (takes supervisor directly to student list)
- **Type:** `rotation`
- **Recipients:** All users with matching supervisor role for the NEW department

---

## Verification of Existing Query

### GET /api/scores/my-students Query Analysis

**File:** `routes/scores.js` (lines 48-54)

**Query:**
```javascript
const { data: rawStudents, error: studentsError } = await supabase
  .from('students')
  .select(`
    *,
    userId:users!students_user_id_fkey(id, full_name, email)
  `)
  .eq('status', 'approved')
  .eq('current_department', assignedDept);  // ← KEY FILTER
```

**Department Mapping:**
```javascript
const departmentMap = {
  supervisor_fo: 'Front Office',
  supervisor_hk: 'Housekeeping',
  supervisor_kt: 'Kitchen',
  supervisor_fb: 'F&B Service'
};

const assignedDept = departmentMap[req.user.role];
```

### ✅ CONFIRMED: Automatic Student Visibility

**How it works:**
1. Supervisor logs in with role `supervisor_hk` (for example)
2. Role maps to department: `Housekeeping`
3. Query filters: `.eq('current_department', 'Housekeeping')`
4. Returns only students where `current_department = 'Housekeeping'`

**Result:** When HR updates a student's `current_department` to "Housekeeping":
- ✅ Student **automatically appears** in Housekeeping supervisor's dashboard
- ✅ No additional code needed
- ✅ Query is already correct

**This means:**
- Initial assignment → student appears in supervisor's list immediately ✅
- Department rotation → student appears in new supervisor's list immediately ✅
- Department rotation → student disappears from old supervisor's list automatically ✅

---

## Department to Supervisor Role Mapping

| Department Name | Supervisor Role | Query Filter |
|----------------|-----------------|--------------|
| Front Office | `supervisor_fo` | `.eq('current_department', 'Front Office')` |
| Housekeeping | `supervisor_hk` | `.eq('current_department', 'Housekeeping')` |
| Kitchen | `supervisor_kt` | `.eq('current_department', 'Kitchen')` |
| F&B Service | `supervisor_fb` | `.eq('current_department', 'F&B Service')` |

**Mapping is consistent:**
- Used in scores.js for filtering students ✅
- Used in applications.js for sending notifications ✅
- Same department names in both places ✅

---

## Helper Function Used

### notifyAllWithRole()

**File:** `routes/utils/notifications.js`

**Function signature:**
```javascript
const notifyAllWithRole = async (role, title, message, link = '', type = 'application')
```

**What it does:**
1. Queries all users with specified role
2. Creates notification for each user
3. Handles errors gracefully (logs but doesn't throw)

**Why use this:**
- ✅ Handles multiple supervisors with same role (if any)
- ✅ Already exists and tested
- ✅ Used elsewhere (HR notifications, etc.)
- ✅ Non-fatal errors (won't break the approval/rotation flow)

---

## Complete Flow Examples

### Example 1: Initial Assignment

**Scenario:** HR approves student "John Doe" and assigns to Kitchen

1. **HR Action:**
   - PUT /api/applications/:id/approve
   - Body: `{ currentDepartment: "Kitchen", ... }`

2. **Backend Actions:**
   - Updates student: `current_department = "Kitchen"`
   - Creates notification for John: "Internship Approved..."
   - Maps "Kitchen" → `supervisor_kt`
   - Finds all users with role `supervisor_kt`
   - Creates notification for each: "New Student Assigned: John Doe has been assigned to your department (Kitchen)."

3. **Supervisor Experience:**
   - Receives notification (bell icon shows red dot)
   - Clicks notification → goes to `/scores/my-students`
   - Sees John Doe in student list (because `current_department = "Kitchen"`)
   - Can submit scores for John

---

### Example 2: Department Rotation

**Scenario:** HR moves "Jane Smith" from Housekeeping to F&B Service

1. **HR Action:**
   - PUT /api/applications/:id/next-department

2. **Backend Actions:**
   - Current: `current_department = "Housekeeping"`
   - Next in rotation: `"F&B Service"`
   - Updates student: `current_department = "F&B Service"`
   - Adds "Housekeeping" to `completed_departments`
   - Creates notification for Jane: "Department Rotation Update..."
   - Maps "F&B Service" → `supervisor_fb`
   - Finds all users with role `supervisor_fb`
   - Looks up Jane's full name
   - Creates notification for each F&B supervisor: "New Student in Department: Jane Smith has rotated into your department (F&B Service)."

3. **Old Supervisor (Housekeeping):**
   - Jane disappears from their student list (no longer `current_department = "Housekeeping"`)

4. **New Supervisor (F&B Service):**
   - Receives notification
   - Clicks notification → goes to `/scores/my-students`
   - Sees Jane Smith in student list (because `current_department = "F&B Service"`)
   - Can submit scores for Jane

---

## Edge Cases Handled

### 1. Invalid Department Name
```javascript
const supervisorRole = supervisorRoleMap[currentDepartment];
if (supervisorRole) {  // ← Only notify if valid mapping exists
  await notifyAllWithRole(...);
}
```
**Result:** If department name doesn't match map, notification simply skips (no error)

### 2. No Supervisors for Role
- `notifyAllWithRole()` queries users with that role
- If none found, loop doesn't run
- No error thrown, no notifications sent
- **Safe:** Won't break the approval/rotation flow

### 3. Student Name Unavailable (Rotation)
```javascript
const studentName = userData?.full_name || 'A student';
```
**Result:** Notification says "A student has rotated..." if name lookup fails

### 4. Notification Creation Fails
- `createNotification()` has try-catch
- Logs error but doesn't throw
- **Safe:** Approval/rotation continues even if notification fails

---

## Testing Checklist

### Test 1: Initial Assignment Notification
- [ ] HR approves student and assigns to "Kitchen"
- [ ] Student receives "Internship Approved" notification
- [ ] Supervisor with role `supervisor_kt` receives "New Student Assigned" notification
- [ ] Notification click goes to `/scores/my-students`
- [ ] Student appears in Kitchen supervisor's dashboard

### Test 2: Department Rotation Notification
- [ ] HR moves student to next department (e.g., Housekeeping → F&B Service)
- [ ] Student receives "Department Rotation Update" notification
- [ ] F&B supervisor receives "New Student in Department" notification
- [ ] Student appears in F&B supervisor's dashboard
- [ ] Student disappears from Housekeeping supervisor's dashboard

### Test 3: Multiple Supervisors (If Applicable)
- [ ] If multiple users have role `supervisor_hk`
- [ ] All receive notification
- [ ] All see student in their dashboard

### Test 4: Student Query Filter
- [ ] Login as Kitchen supervisor (`supervisor_kt`)
- [ ] GET /api/scores/my-students
- [ ] Verify only students with `current_department = "Kitchen"` returned
- [ ] Verify `status = "approved"` filter also applies

---

## Files Modified

1. **`routes/applications.js`** (3 changes)
   - Line 17: Added `notifyAllWithRole` to imports
   - Lines 158-172: Added supervisor notification to approval route
   - Lines 366-391: Added supervisor notification to rotation route

---

## Related Routes

### Routes That Assign/Change Departments

1. **PUT /api/applications/:id/approve** ✅ Now notifies supervisor
   - Sets initial `current_department`
   - Triggers first supervisor notification

2. **PUT /api/applications/:id/next-department** ✅ Now notifies supervisor
   - Updates `current_department` to next in rotation
   - Triggers supervisor notification for new department

3. **No other routes modify `current_department`** ✅ Complete coverage

---

## API Contract (No Breaking Changes)

### Existing Routes

**PUT /api/applications/:id/approve**
- Request body: ✅ Unchanged
- Response: ✅ Unchanged
- Side effect: ✅ Added notification (non-breaking)

**PUT /api/applications/:id/next-department**
- Request body: ✅ Unchanged (no body)
- Response: ✅ Unchanged
- Side effect: ✅ Added notification (non-breaking)

**GET /api/scores/my-students**
- Request: ✅ Unchanged
- Response: ✅ Unchanged
- Query: ✅ Already correct (no change needed)

---

## Performance Considerations

### Additional Queries per Request

**Approval Route:**
- +1 query: Find supervisors with role (SELECT from users)
- +N queries: Create notification for each supervisor (usually N=1)
- **Total:** ~2 queries added

**Rotation Route:**
- +1 query: Get student name (SELECT from users)
- +1 query: Find supervisors with role (SELECT from users)
- +N queries: Create notification for each supervisor (usually N=1)
- **Total:** ~3 queries added

**Impact:** Minimal - these are lightweight queries on indexed fields (`role`, `id`)

---

## Security Considerations

### Access Control
- ✅ Both routes protected by `protect` middleware
- ✅ Both routes require `requireRole('hr')`
- ✅ Only HR can trigger these notifications

### Notification Recipients
- ✅ Notifications only sent to users with specific supervisor roles
- ✅ No risk of leaking student info to wrong users
- ✅ RLS policies on notifications table ensure proper access

---

## Future Enhancements (Optional)

1. **Email Notification to Supervisor**
   - Could add email alongside in-app notification
   - Would require supervisor email preferences

2. **Notification for Departing Students**
   - Notify old supervisor when student rotates away
   - Message: "Jane Smith has completed rotation in your department"

3. **Batch Assignment Notifications**
   - If HR assigns multiple students at once
   - Could group into single notification: "3 new students assigned"

---

## Summary

### ✅ What Was Added

1. Supervisor notification on initial student assignment
2. Supervisor notification on department rotation
3. Student name lookup for rotation notification

### ✅ What Was Verified

1. GET /api/scores/my-students query filters correctly
2. Students automatically appear/disappear based on current_department
3. Department-to-role mapping is consistent
4. Helper function notifyAllWithRole exists and works

### ✅ What Remains Correct

1. All existing API contracts unchanged
2. No breaking changes to frontend
3. Performance impact minimal
4. Error handling graceful (non-fatal failures)

---

**Feature Status: Complete and Ready for Testing** ✅
