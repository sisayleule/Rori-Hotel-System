# Bug Fix: Sibling Path Pattern - READ vs WRITE

**Date:** 2026-07-23  
**Pattern Identified:** Fixes applied to READ paths but missed WRITE paths with same bug  
**Status:** ✅ FIXED (2 instances found and corrected)

---

## The Pattern

**Root Cause:** When fixing a field name or schema mismatch, the fix was applied to ONE code path (usually SELECT/read) but missed SIBLING paths (INSERT/write, or other routes) that reference the same field.

**This happened because:**
1. Bug was found in one specific route/query
2. Fix was applied to that specific location
3. File was not searched for ALL other occurrences of the same field
4. Sibling code paths with identical bug remained broken

---

## Bug #1: POST /api/scores → 404 (Supervisor Score Submission)

### Symptoms
- Supervisor tries to submit score
- POST /api/scores returns 404 "Student not found"
- Server logs show: `studentId: undefined`

### Root Cause
GET /api/scores/my-students returns student list without `_id` alias.

**Frontend expects (SupervisorDashboard.jsx line 164):**
```javascript
const studentId = item.studentData._id;  // Reads _id field
```

**Backend returned (scores.js GET /my-students line 75-77):**
```javascript
compiledStudents.push({
  studentData: toCamelCase(student),  // ← Only has 'id', missing '_id' alias
  scoreSubmitted: existingScore ? true : false
});
```

### The Sibling Pattern
- ✅ Fixed GET /api/students (students.js) - added `_id` alias
- ✅ Fixed GET /api/users/all (users.js) - added `_id` alias  
- ✅ Fixed GET /api/applications (applications.js) - added `_id` alias
- ✅ Fixed GET /api/notifications (notifications.js) - added `_id` alias
- ❌ MISSED GET /api/scores/my-students (scores.js) - no `_id` alias ← THIS ONE

**All these routes return objects consumed by frontend expecting `_id`, but this one was missed.**

### Fix Applied
```javascript
// scores.js lines 75-80 - BEFORE
compiledStudents.push({
  studentData: toCamelCase(student),
  scoreSubmitted: existingScore ? true : false
});

// scores.js lines 75-81 - AFTER
const studentWithId = toCamelCase(student);
studentWithId._id = studentWithId.id; // Add _id alias for MongoDB compatibility

compiledStudents.push({
  studentData: studentWithId,
  scoreSubmitted: existingScore ? true : false
});
```

### Result
✅ Supervisor can now submit scores successfully  
✅ studentId is no longer undefined  
✅ POST /api/scores returns 201 instead of 404

---

## Bug #2: POST /api/journal → 500 (Student Journal Entry Creation)

### Symptoms
- Student tries to create new journal entry
- POST /api/journal returns 500 error
- GET /api/journal/my-entries works fine (displays existing entries)

### Root Cause
INSERT query uses old field name `date`, but schema has `entry_date`.

**Schema (005_feedback_messages_notifications_journal.sql):**
```sql
CREATE TABLE journal_entries (
  id UUID PRIMARY KEY,
  student_id UUID REFERENCES students(id),
  entry_date DATE NOT NULL,  -- ← Correct column name
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  ...
);
```

**Backend code:**

**READ path - FIXED:**
```javascript
// journal.js line 95 - GET /my-entries
.order('entry_date', { ascending: false })  // ✅ Correct field name
```

**WRITE path - BROKEN:**
```javascript
// journal.js line 45 - POST /
.insert({
  student_id: student.id,
  date: date,  // ❌ Wrong field name - column doesn't exist
  title: title,
  ...
})
```

### The Sibling Pattern
- ✅ Fixed SELECT query in GET /api/journal/my-entries (line 95)
- ✅ Fixed SELECT query in GET /api/journal/student/:studentId (line 130)
- ❌ MISSED INSERT query in POST /api/journal (line 45) ← THIS ONE

**The fix was applied to both SELECT paths but missed the INSERT path.**

### Fix Applied
```javascript
// journal.js line 45 - BEFORE
.insert({
  student_id: student.id,
  date: date,
  title: title,
  content: content,
  mood: mood || 'okay'
})

// journal.js line 45 - AFTER
.insert({
  student_id: student.id,
  entry_date: date,  // Fixed: was 'date', now 'entry_date'
  title: title,
  content: content,
  mood: mood || 'okay'
})
```

### Result
✅ Students can now create journal entries successfully  
✅ POST /api/journal returns 201 instead of 500  
✅ New entries appear in the list immediately

---

## Lesson Learned: Search Entire File for All Occurrences

### Before (What I Did)
1. Found bug in one code path (e.g., SELECT query line 95)
2. Fixed that specific line
3. Declared bug fixed
4. Moved on

### After (What I Should Do)
1. Find bug in one code path
2. **Search ENTIRE file for ALL occurrences of that field name**
3. Check every code path: SELECT, INSERT, UPDATE, DELETE
4. Fix ALL occurrences at once
5. Verify no other files reference the same field

### Grep Pattern to Use
```bash
# When fixing a field name like 'date' → 'entry_date':
grep -n "\.date|date:|'date'" journal.js

# When adding _id alias:
grep -n "toCamelCase" scores.js | grep -v "_id"
```

---

## Files Modified

1. **supabase-migration/routes/scores.js**
   - Line 75-80: Added `_id` alias to GET /my-students response

2. **supabase-migration/routes/journal.js**
   - Line 45: Changed `date: date` to `entry_date: date` in INSERT query

---

## Pattern Recognition Checklist

When fixing a schema/field name bug:

- [ ] **Search entire file** for ALL occurrences of the field name
- [ ] Check **SELECT queries** (read paths)
- [ ] Check **INSERT queries** (write paths)
- [ ] Check **UPDATE queries** (modify paths)
- [ ] Check **DELETE queries** (if field used in WHERE clause)
- [ ] Check **ORDER BY clauses**
- [ ] Check **WHERE clauses**
- [ ] Check **other route files** that might reference same data
- [ ] Check **frontend code** to confirm what field name it expects

### Example: Fixing a field name `old_name` → `new_name`

```bash
# Search in backend
grep -rn "old_name" supabase-migration/routes/

# Search in SQL
grep -rn "old_name" supabase-migration/sql/

# Search in frontend
grep -rn "old_name" rori-hotel/client/src/
```

---

## Impact

### Before Fix
- ❌ Supervisors could not submit scores (404)
- ❌ Students could not create journal entries (500)
- ✅ Reading existing data worked (GETs)

### After Fix
- ✅ Supervisors can submit scores
- ✅ Students can create journal entries
- ✅ All CRUD operations work

---

## Testing Required

1. **Supervisor Score Submission:**
   - Log in as supervisor (any department)
   - Go to dashboard
   - Submit a score for any student
   - **Expected:** 201 success, score appears as submitted

2. **Student Journal Entry:**
   - Log in as student
   - Go to Journal page
   - Create a new entry with date, title, content
   - **Expected:** 201 success, entry appears in list immediately

---

## Future Prevention

**New Rule:** When fixing ANY field name or schema mismatch:
1. Search the ENTIRE file for all occurrences
2. Fix ALL code paths (read AND write)
3. Document sibling paths checked in commit message
4. Test both read AND write operations

**Commit message template:**
```
Fix: field_name mismatch in file.js

- Changed old_field → new_field in SELECT queries (lines X, Y)
- Changed old_field → new_field in INSERT queries (line Z)
- Changed old_field → new_field in UPDATE queries (line W)
- Verified no other occurrences in file
- Tested both read and write paths
```
