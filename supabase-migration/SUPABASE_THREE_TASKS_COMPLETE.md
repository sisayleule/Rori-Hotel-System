# Three Tasks - Supabase Implementation Complete

## Task 1: Supervisor Notification on Department Move ✅

**File:** `supabase-migration/routes/applications.js`  
**Route:** `PUT /api/applications/:id/next-department`  
**Lines:** ~420-445

### Code Added (Supabase Pattern):
```javascript
// Notify supervisor of new student arrival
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

**Student appears in supervisor dashboard:** YES  
The `/api/scores/my-students` endpoint filters by `current_department`, so students automatically appear when moved.

---

## Task 2: Supervisor Student Detail Page ✅

**Backend File:** `supabase-migration/routes/scores.js`  
**New Route Added:** `GET /api/scores/my-students/:id`  
**Lines:** ~95-145

### Backend Code (Supabase Pattern):
```javascript
router.get('/my-students/:id', protect, requireRole('supervisor_fo', 'supervisor_hk', 'supervisor_kt', 'supervisor_fb'), async (req, res) => {
  try {
    const departmentMap = {
      supervisor_fo: 'Front Office',
      supervisor_hk: 'Housekeeping',
      supervisor_kt: 'Kitchen',
      supervisor_fb: 'F&B Service'
    };
    
    const assignedDept = departmentMap[req.user.role];
    const studentId = req.params.id;
    
    // Query student and verify they're in supervisor's department
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select(`
        *,
        userId:users!students_user_id_fkey(*)
      `)
      .eq('id', studentId)
      .eq('status', 'approved')
      .eq('current_department', assignedDept)  // DEPARTMENT ISOLATION
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: 'Student not found or not assigned to your department' });
    }
    
    // Check if supervisor already submitted score
    const { data: existingScore } = await supabase
      .from('supervisor_scores')
      .select('*')
      .eq('student_id', studentId)
      .eq('supervisor_id', req.user.userId)
      .maybeSingle();
    
    return res.status(200).json({
      student: toCamelCase(student),
      scoreSubmitted: existingScore ? true : false,
      existingScore: existingScore ? toCamelCase(existingScore) : null
    });
    
  } catch (err) {
    console.error('Error fetching student detail for supervisor:', err);
    return res.status(500).json({ message: 'Could not fetch student details' });
  }
});
```

**Department Isolation:** YES - `.eq('current_department', assignedDept)` ensures supervisors can ONLY view students in their department.

**Frontend Files:**
- `rori-hotel/client/src/pages/supervisor/SupervisorStudentDetail.jsx` - Already created
- `rori-hotel/client/src/pages/supervisor/SupervisorStudents.jsx` - Already created
- Route registered in `rori-hotel/client/src/App.jsx`

**These frontend files work with BOTH MongoDB and Supabase backends** (they just call `/api/scores/my-students` and `/api/scores` endpoints).

---

## Task 3: Block Department Move Without Score ✅

**File:** `supabase-migration/routes/applications.js`  
**Route:** `PUT /api/applications/:id/next-department`  
**Lines:** ~365-405

### Validation Code Added (Supabase Pattern):
```javascript
// Check if at last department
if (currentIndex === student.department_rotation_order.length - 1) {
  return res.status(400).json({ message: "student has already completed all departments in rotation" });
}

// VALIDATION: Check that current department supervisor has submitted evaluation score
const currentDepartment = student.current_department;

const { data: submittedScore, error: scoreError } = await supabase
  .from('supervisor_scores')
  .select('*, supervisor:users!supervisor_scores_supervisor_id_fkey(full_name)')
  .eq('student_id', studentId)
  .eq('department', currentDepartment)
  .eq('is_submitted', true)
  .maybeSingle();

if (!submittedScore) {
  // Get supervisor name for error message
  const supervisorRoleMap = {
    'Front Office': 'supervisor_fo',
    'Housekeeping': 'supervisor_hk',
    'Kitchen': 'supervisor_kt',
    'F&B Service': 'supervisor_fb'
  };
  
  const supervisorRole = supervisorRoleMap[currentDepartment];
  let supervisorName = `the ${currentDepartment} supervisor`;
  
  if (supervisorRole) {
    const { data: supervisorUser } = await supabase
      .from('users')
      .select('full_name')
      .eq('role', supervisorRole)
      .maybeSingle();
    
    if (supervisorUser) {
      supervisorName = supervisorUser.full_name;
    }
  }
  
  return res.status(400).json({ 
    message: `Cannot advance — ${supervisorName} has not yet submitted an evaluation for ${currentDepartment}. Please ensure the supervisor completes their evaluation before moving to the next department.`
  });
}
```

### Exact Error Message:
```
Cannot advance — [Supervisor Full Name] has not yet submitted an evaluation for [Department Name]. Please ensure the supervisor completes their evaluation before moving to the next department.
```

**Frontend Alert (Already in HRApplicationDetail.jsx):**
```javascript
catch (err) {
  const errorMessage = err.response?.data?.message || 'failed to move student...';
  setActionError(errorMessage);
  
  if (errorMessage.includes('Cannot advance') || errorMessage.includes('has not yet submitted an evaluation')) {
    alert(`⚠️ SUPERVISOR EVALUATION REQUIRED\n\n${errorMessage}`);
  }
}
```

---

## Supabase vs MongoDB Pattern Comparison

### MongoDB Pattern (OLD - Wrong Files):
```javascript
const Student = require('../models/Student');
const student = await Student.findById(id).populate('userId');
```

### Supabase Pattern (NEW - Correct Files):
```javascript
const supabase = require('./utils/supabaseClient');
const { data: student } = await supabase
  .from('students')
  .select('*, userId:users!students_user_id_fkey(*)')
  .eq('id', id)
  .single();
```

---

## Files Modified

### Supabase Backend (✅ Correct):
1. **`supabase-migration/routes/applications.js`**
   - Added validation to block department move without score
   - Notification already existed (was already correct)

2. **`supabase-migration/routes/scores.js`**
   - Updated `/my-students` to return flat array
   - Added `/my-students/:id` endpoint for student detail

### Frontend (✅ Works with Both Backends):
1. **`rori-hotel/client/src/pages/supervisor/SupervisorStudentDetail.jsx`** - Created earlier
2. **`rori-hotel/client/src/pages/supervisor/SupervisorStudents.jsx`** - Created earlier
3. **`rori-hotel/client/src/pages/supervisor/SupervisorDashboard.jsx`** - Fixed to use flat array
4. **`rori-hotel/client/src/pages/hr/HRApplicationDetail.jsx`** - Added alert popup
5. **`rori-hotel/client/src/App.jsx`** - Routes registered

---

## Which Server Should Be Running?

### Current State:
- **MongoDB backend:** Running on port 5000 ❌
- **Supabase backend:** NOT running ❌
- **Client:** Points to port 5000 (MongoDB)

### To Use Supabase Backend:

1. **Stop MongoDB backend:**
   ```bash
   # Kill process on port 5000
   ```

2. **Start Supabase backend:**
   ```bash
   cd supabase-migration
   npm run dev
   # Should start on port 5001
   ```

3. **Update client .env:**
   ```
   # rori-hotel/client/.env.local
   VITE_API_URL=http://localhost:5001/api
   ```

4. **Restart client:**
   ```bash
   cd rori-hotel/client
   npm run dev
   ```

---

## Testing Checklist

### With Supabase Backend Running:

1. **Task 1: Supervisor Notification**
   - [ ] Login as HR
   - [ ] Move student to next department
   - [ ] Login as supervisor of that department
   - [ ] Check notifications (should see "New Student in Department")
   - [ ] Check dashboard (student should appear in list)

2. **Task 2: Supervisor Student Detail**
   - [ ] Login as supervisor
   - [ ] Click "Students" in sidebar
   - [ ] See list of students in department
   - [ ] Click "View Profile" on a student
   - [ ] See full student detail page
   - [ ] See score submission form
   - [ ] Submit scores (4 sub-scores)
   - [ ] Verify no HR-only buttons (approve/reject/ban)

3. **Task 3: Block Move Without Score**
   - [ ] Login as HR
   - [ ] Find student in first department
   - [ ] Try "Move to Next Department" WITHOUT supervisor score
   - [ ] Should see popup alert with supervisor name
   - [ ] Should see red error banner
   - [ ] Have supervisor submit score
   - [ ] Try move again - should succeed

---

## Database Schema (Supabase/PostgreSQL)

### Tables:
- `students` - Student profiles with `current_department` field
- `supervisor_scores` - Evaluation scores with `is_submitted` flag
- `users` - All user accounts with `role` field
- `notifications` - Notification system

### Key Fields:
- `students.current_department` - Current department in rotation
- `students.department_rotation_order` - Array of 4 departments
- `students.completed_departments` - Array of finished departments
- `supervisor_scores.is_submitted` - Boolean flag (locked score)
- `supervisor_scores.department` - Which department score is for

---

## Summary

✅ **All three tasks implemented in Supabase backend**  
✅ **Using correct Supabase query patterns (no Mongoose)**  
✅ **Frontend already compatible (calls API endpoints)**  
⏸️ **Need to switch from MongoDB to Supabase backend**

**Next Step:** Start Supabase backend and point client to port 5001

