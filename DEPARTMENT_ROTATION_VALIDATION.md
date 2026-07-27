# Department Rotation Validation - Implementation Complete

## Overview
Added validation to prevent HR from moving students to the next department in their rotation until the current department's supervisor has submitted their evaluation score.

## Backend Changes

### File: `rori-hotel/server/routes/applications.js`

#### Route: `PUT /:id/next-department`

**Added Validation Check:**
Before allowing department advancement, the system now:

1. **Queries SupervisorScore collection** for a submitted evaluation:
   ```javascript
   const submittedScore = await SupervisorScore.findOne({
     studentId: studentId,          // Match student ID
     department: currentDepartment,  // Match current department
     isSubmitted: true               // Ensure score is submitted (locked)
   }).populate('supervisorId', 'fullName');
   ```

2. **Blocks advancement if no score found:**
   - Returns HTTP 400 status code
   - Provides specific error message with supervisor name and department

3. **Error message format:**
   ```
   "Cannot advance — [Supervisor Full Name] has not yet submitted an evaluation for [Current Department]. Please ensure the supervisor completes their evaluation before moving to the next department."
   ```

**Example error messages:**
- `"Cannot advance — John Smith has not yet submitted an evaluation for Housekeeping. Please ensure the supervisor completes their evaluation before moving to the next department."`
- `"Cannot advance — the Kitchen supervisor has not yet submitted an evaluation for Kitchen. Please ensure the supervisor completes their evaluation before moving to the next department."` (fallback when supervisor name not found)

#### Code Location:
Lines ~140-175 in `applications.js` - inserted validation check before the existing department advancement logic.

#### Validation Flow:
```
1. Student ID extracted from URL
2. Student record fetched and validated
3. Rotation order validated (must have 4 departments)
4. Current department index calculated
5. Check if already in last department
6. ✅ NEW: Query for submitted supervisor score for current department
7. ✅ NEW: If no score found, return 400 error with supervisor name + department
8. If validation passes, proceed with department advancement
9. Update completed departments array
10. Update current department to next in rotation
11. Send notifications to student and new department supervisor
```

## Frontend Changes

### File: `rori-hotel/client/src/pages/hr/HRApplicationDetail.jsx`

#### Function: `handleMoveToNextDepartment`

**Updated Error Handling:**

**Before:**
```javascript
catch (err) {
  console.error('Failed to move to next department:', err);
  setActionError('failed to move student to next department please try again.');
}
```

**After:**
```javascript
catch (err) {
  console.error('Failed to move to next department:', err);
  // Display specific error message from backend if available
  const errorMessage = err.response?.data?.message || 
    'failed to move student to next department please try again.';
  setActionError(errorMessage); // Display backend validation message
}
```

#### User Experience:
- **Validation error** shows in red alert banner at top of page
- **Message is specific** and tells HR exactly which supervisor hasn't submitted evaluation
- **No generic errors** - always shows the backend message when available
- **Stays visible** until user dismisses or performs another action

## Testing Scenarios

### Scenario 1: Supervisor Has Not Submitted Score
**Setup:**
- Student is in Housekeeping department
- Housekeeping supervisor has not submitted evaluation

**Action:**
- HR clicks "Move to Next Department" button

**Expected Result:**
- ❌ Request fails with HTTP 400
- Error message displays: `"Cannot advance — [Supervisor Name] has not yet submitted an evaluation for Housekeeping. Please ensure the supervisor completes their evaluation before moving to the next department."`
- Student remains in Housekeeping department
- No notification sent

### Scenario 2: Supervisor Has Submitted Score
**Setup:**
- Student is in Housekeeping department
- Housekeeping supervisor has submitted and locked evaluation (isSubmitted: true)

**Action:**
- HR clicks "Move to Next Department" button

**Expected Result:**
- ✅ Request succeeds with HTTP 200
- Success message displays: `"student moved to next department successfully. Notification sent to student."`
- Student moves to next department in rotation order
- Housekeeping added to completedDepartments array
- Notification sent to student
- Notification sent to next department supervisor
- Page refreshes with updated student data

### Scenario 3: Multiple Department Rotations
**Setup:**
- Student rotation order: [Front Office, Housekeeping, Kitchen, F&B Service]
- Currently in Front Office
- FO supervisor has submitted score

**Action:**
- HR moves student from FO → Housekeeping (succeeds)
- HK supervisor submits score
- HR moves student from Housekeeping → Kitchen (succeeds)
- HR attempts to move from Kitchen → F&B before Kitchen supervisor submits

**Expected Result:**
- First two advances succeed ✅
- Third advance fails ❌ with validation message about Kitchen supervisor
- After Kitchen supervisor submits, fourth advance succeeds ✅

## Database Schema

### SupervisorScore Collection Fields Used:
- `studentId` (ObjectId) - References Student collection
- `supervisorId` (ObjectId) - References User collection  
- `department` (String) - Department name (Front Office, Housekeeping, Kitchen, F&B Service)
- `isSubmitted` (Boolean) - True when supervisor locks/submits their evaluation
- `score` (Number) - Overall evaluation score (0-100)

### Key Query Pattern:
```javascript
SupervisorScore.findOne({
  studentId: <student_id>,
  department: <current_department>,
  isSubmitted: true
})
```

## Business Logic

### Why This Validation Is Important:
1. **Ensures evaluation completeness** - Every department must evaluate the student
2. **Prevents premature advancement** - Students can't skip evaluation periods
3. **Maintains data integrity** - Final results require all 4 department scores
4. **Clear accountability** - HR knows exactly which supervisor needs to act
5. **Protects final grading** - Cannot publish results without all scores

### Department Rotation Flow:
```
Pending Application
    ↓ (HR approves with rotation order)
Front Office (Dept 1)
    ↓ (FO supervisor submits score)
Housekeeping (Dept 2)
    ↓ (HK supervisor submits score)
Kitchen (Dept 3)
    ↓ (KT supervisor submits score)
F&B Service (Dept 4)
    ↓ (FB supervisor submits score)
Ready for Final Results
    ↓ (HR publishes results)
Internship Complete
```

### Supervisor Role → Department Mapping:
```javascript
const departmentToRoleMap = {
  'Front Office': 'supervisor_fo',
  'Housekeeping': 'supervisor_hk',
  'Kitchen': 'supervisor_kt',
  'F&B Service': 'supervisor_fb'
};
```

## Error Messages

### Validation Errors (HTTP 400):
1. `"student not found"` - Invalid student ID
2. `"student does not have a valid rotation order configured"` - Missing or incomplete rotation setup
3. `"student has already completed all departments in rotation"` - Already in last department
4. `"Cannot advance — [name] has not yet submitted an evaluation for [dept]. Please ensure the supervisor completes their evaluation before moving to the next department."` - **NEW validation**

### Success Response (HTTP 200):
```json
{
  "message": "student moved to next department successfully",
  "student": { ... updated student object ... }
}
```

## Files Modified

### Backend:
1. `rori-hotel/server/routes/applications.js`
   - Added SupervisorScore import
   - Added validation query before department advancement
   - Added supervisor name lookup for error message
   - Returns 400 with specific message when validation fails

### Frontend:
1. `rori-hotel/client/src/pages/hr/HRApplicationDetail.jsx`
   - Updated error handling in `handleMoveToNextDepartment` function
   - Now displays backend error message instead of generic "failed" message
   - Error message shows in red alert banner with full context

## Integration Points

### Dependencies:
- **Student model** - Stores currentDepartment, departmentRotationOrder, completedDepartments
- **SupervisorScore model** - Stores submitted evaluations by department
- **User model** - Provides supervisor full names for error messages
- **Notification system** - Sends alerts to students and supervisors on rotation

### Related Routes:
- `POST /api/scores` - Supervisors submit evaluations here
- `GET /api/scores/student/:studentId` - HR views all scores for a student
- `POST /api/scores/results/:studentId` - HR publishes final results (requires all 4 scores)

## Next Steps (Optional Enhancements)

1. **Visual indicators on HR page:**
   - Show checkmarks for departments with submitted scores
   - Highlight next department in rotation
   - Display warning icon if supervisor hasn't submitted yet

2. **Proactive notifications:**
   - Remind supervisors after X days if score not submitted
   - Alert HR when all scores submitted and student ready to advance

3. **Bulk rotation:**
   - Allow HR to advance multiple students at once if all have submitted scores

4. **Score submission deadline:**
   - Configure deadline per department rotation period
   - Automatically notify HR and supervisor when deadline approaching

---
**Status**: ✅ Complete and Ready for Testing  
**Date**: 2026-07-25  
**Impact**: Prevents data integrity issues and ensures complete evaluation coverage
