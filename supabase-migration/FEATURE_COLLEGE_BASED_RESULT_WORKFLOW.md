# Feature: College-Based Result Publishing Workflow

## Overview
Refined the final result publishing workflow to intelligently route notifications based on student's college affiliation.

## Implementation Date
July 24, 2026

## Business Rules

### Path A: Hawassa Polytechnic College or Selam College Students
**When HR publishes a result for these students:**
- ✅ Result is saved to database with `published_at` timestamp (Gate 1 passed)
- ✅ **Notification sent to college manager** (NOT student)
- ✅ **Email NOT sent to student**
- ✅ Response: `"Result submitted — awaiting review and publish by [College Manager Name]"`
- ⏳ Student CANNOT see result yet (Gate 2: `result_published_by_college = false`)
- ⏳ College manager must separately publish via their dashboard to make it visible to student

### Path B: Other College or No College Students
**When HR publishes a result for these students:**
- ✅ Result is saved to database with `published_at` timestamp (Gate 1 passed)
- ✅ **Notification sent to student** (NOT college manager)
- ✅ **Email sent to student**
- ✅ Response: `"Result published — visible to student immediately"`
- ✅ Student CAN see result immediately (no Gate 2 applies)

## Code Changes

### File: `supabase-migration/routes/scores.js`
**Route: POST /results/:studentId**
**Lines: ~438-520**

Added college-based workflow branching after `final_results` upsert:

```javascript
// Determine visibility and notification routing based on student's college
const collegeName = studentDoc.college_name?.trim() || '';
const requiresCollegeApproval = 
  collegeName === 'Hawassa Polytechnic College' || 
  collegeName === 'Selam College';

if (requiresCollegeApproval && studentDoc.college_manager_id) {
  // Path A: Hawassa/Selam - notify college manager only
  // - Get college manager details
  // - Create notification for college manager
  // - Return message: "Result submitted — awaiting review and publish by [Manager Name]"
} else {
  // Path B: No/other college - notify student directly
  // - Create notification for student
  // - Send result email to student
  // - Return message: "Result published — visible to student immediately"
}
```

**Key Implementation Details:**
1. Uses exact string matching: `'Hawassa Polytechnic College'` and `'Selam College'`
2. Checks `studentDoc.college_manager_id` exists before notifying manager
3. Falls back to generic message if college manager not found
4. Returns `requiresCollegeApproval` boolean in response for frontend use

**Response Structure:**
```json
{
  "message": "Result published — visible to student immediately",
  "result": { ...finalResultData... },
  "requiresCollegeApproval": false
}
```

## Compatibility with Existing Logic

### Dual-Gate System (students.js GET /my-results)
**Gate 1: HR Publication**
- Checks: `final_results.published_at` is not null
- Status: ✅ Compatible - HR publishing sets this timestamp in both paths

**Gate 2: College Manager Publication** (if applicable)
- Checks: `students.college_name` is empty OR `students.result_published_by_college = true`
- Status: ✅ Compatible - New feature only changes notifications, not gate logic

**Why This Works:**
- The new feature refines WHO gets notified (college manager vs student)
- It does NOT change the visibility gates
- Existing `college_name` check in students.js still correctly blocks/allows visibility
- Students with ANY `college_name` still require college manager approval (existing behavior)
- Only the notification routing changed, not the authorization logic

## Notification Details

### College Manager Notification (Path A)
```javascript
Title: 'New Result Pending Review'
Message: 'Final result for [Student Name] is ready for your review and approval.'
Link: '/college-manager/students/[studentId]/result'
Type: 'result'
```

### Student Notification (Path B)
```javascript
Title: 'Result Published'
Message: 'Your internship result has been published. You can now view your scores and download your certificate.'
Link: '/student/results'
Type: 'result'
```

## Testing Scenarios

### Test 1: Hawassa Student
1. HR publishes result for student with `college_name = 'Hawassa Polytechnic College'`
2. Expected response: `"Result submitted — awaiting review and publish by [Manager Name]"`
3. Expected: College manager receives notification
4. Expected: Student does NOT receive notification
5. Expected: Student CANNOT see result yet
6. After college manager publishes: Student can see result

### Test 2: Selam Student
1. HR publishes result for student with `college_name = 'Selam College'`
2. Expected response: `"Result submitted — awaiting review and publish by [Manager Name]"`
3. Expected: College manager receives notification
4. Expected: Student does NOT receive notification
5. Expected: Student CANNOT see result yet
6. After college manager publishes: Student can see result

### Test 3: Other College Student
1. HR publishes result for student with `college_name = 'Addis Ababa University'`
2. Expected response: `"Result published — visible to student immediately"`
3. Expected: Student receives notification
4. Expected: College manager does NOT receive notification
5. Expected: Student CAN see result immediately (but still blocked by Gate 2)

### Test 4: No College Student
1. HR publishes result for student with `college_name = ''` (empty)
2. Expected response: `"Result published — visible to student immediately"`
3. Expected: Student receives notification
4. Expected: Student CAN see result immediately
5. Expected: No college manager involved

## Database Fields Used

### students table
- `college_name` (TEXT) - Student's college affiliation
- `college_manager_id` (UUID) - Reference to managing college_manager user
- `result_published_by_college` (BOOLEAN) - Gate 2 flag set by college manager

### final_results table
- `published_at` (TIMESTAMPTZ) - Gate 1 flag set by HR

### notifications table
- Created via `createNotification()` helper

## Future Enhancements
- Consider making the college name list configurable (e.g., environment variable or database table)
- Add college manager email notification in addition to in-app notification
- Add audit log for notification routing decisions
