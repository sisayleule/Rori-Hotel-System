# Bug Report: 404 Routing Errors & 500 Runtime Errors

**Date:** 2026-07-23  
**Status:** 🔍 DIAGNOSED (fixes pending)  
**Session:** Phase 4 Testing - Multi-Role Testing

---

## GROUP 1: 404 ERRORS - Routing/Mounting Issues

### Issue #1A: POST /api/scores → 404 ❌

**Status:** FALSE ALARM / NOT REPRODUCED IN LOGS

**Expected Route:** `POST /api/scores/` (scores.js line 91)
**Mount Point:** `app.use('/api/scores', scoresRoutes)` (server.js line 131)
**Full Path:** `POST /api/scores/` ✅

**Evidence:**
- scores.js has `router.post('/', protect, requireRole('supervisor_fo', 'supervisor_hk', 'supervisor_kt', 'supervisor_fb'), ...)`
- This maps to `POST /api/scores/` (root of mounted path)
- Server logs show NO 404 errors for `/api/scores`
- Logs show successful: `GET /api/scores/student/{uuid}` (200 OK)

**Diagnosis:** Either not reproduced yet, or the frontend is sending to wrong path. Need to check what URL the supervisor score submission form actually POSTs to.

---

### Issue #1B: GET /api/applications/:id → 404 (with MongoDB-style ID) ❌

**Status:** LIKELY FRONTEND BUG - Using MongoDB ID from old data

**Symptoms:**
- URL shows: `/api/applications/6a5f84a21d9889c077f723bf`
- That's a 24-character MongoDB ObjectId, not a Postgres UUID
- Expected format: `/api/applications/6542f01c-3d20-439f-b821-1aa1799c6d17` (36-char UUID)

**Expected Route:** `GET /api/applications/:id` (applications.js line 57)
**Mount Point:** `app.use('/api/applications', applicationsRoutes)` (server.js line 133)
**Full Path:** `GET /api/applications/:id` ✅

**Evidence:**
- applications.js HAS the `:id` route correctly defined
- Server logs show NO 404 errors for `/api/applications/*` in recent requests
- The MongoDB-style ID (6a5f84a21d9889c077f723bf) appears in PHASE_1_COMPLETE.md as old example data

**Root Cause Theories:**

**Theory A:** Frontend is reading `studentId` from auth.js register response, which returns:
```javascript
// auth.js line 288-291
res.status(201).json({
  message: "registration successful please wait for HR approval",
  studentId: studentId  // This IS a UUID from Supabase
});
```

**Theory B:** Old localStorage/browser cache still has MongoDB IDs from testing the original app.

**Theory C:** Somewhere in the frontend, there's a hardcoded test ID or the applications list response is somehow still using MongoDB IDs (unlikely given we already fixed GET /applications to add `_id` alias pointing to UUID).

**Recommended Fix:**
1. Clear browser localStorage and cache
2. Re-test registration flow with a fresh student account
3. Check what ID format is in the applications list response
4. Verify the detail page URL is reading `application.id` or `application._id` (both should be UUIDs now)

---

### Issue #1C: GET /api/messages/thread/hr → 404 ❌✅

**Status:** ROUTE EXISTS BUT FAILS AUTHORIZATION CHECK

**Symptoms:**
```
OPTIONS /api/messages/thread/hr 200 0.145 ms - 0
Authenticated request: userId=6541518a-2933-4d70-982c-f2b901df44a8, role=student
GET /api/messages/thread/hr 404 607.194 ms - 34
```

**Expected Route:** `GET /api/messages/thread/hr` (messages.js line 23)
**Mount Point:** `app.use('/api/messages', messagesRoutes)` (server.js line 135)
**Full Path:** `GET /api/messages/thread/hr` ✅

**Route Definition (messages.js line 23):**
```javascript
router.get('/thread/hr', protect, requireRole('student'), async (req, res) => {
```

**This route EXISTS and is correctly mounted!**

**Why 404 Then?**

Looking at the request flow:
1. OPTIONS preflight succeeds (200 OK)
2. GET request is authenticated (user ID logged)
3. requireRole('student') should pass (role IS student)
4. But returns 404, not 403

**Diagnosis:** The 404 is likely coming from Express not finding a matching route. This happens when:
- The route is defined AFTER a catch-all route, OR
- Another route handler is responding with 404 before reaching this one, OR
- The route isn't being registered at all (module.exports issue)

**Need to Check:**
1. Does messages.js have `module.exports = router;` at the end?
2. Are there any catch-all routes (`router.get('*', ...)`) defined before `/thread/hr`?
3. Is `/thread/hr` defined before or after `/thread/:userId` (order matters - specific before dynamic)?

---

## GROUP 2: 500 ERRORS - Runtime Crashes (REAL ERRORS FOUND IN LOGS)

### Issue #2A: PUT /api/users/profile → 500 ❌

**Status:** CLOUDINARY CONFIGURATION ERROR

**Server Log:**
```
[Cloudinary] Processing file: profilePhoto image/jpeg 98d4e3c28316349f3f7ccc976929e986.jpg
[Cloudinary] Upload params: {"folder":"rori-hotel-uploads/profile-photos",...}
❌ Unhandled request error: undefined
PUT /api/users/profile 500 12.877 ms - 2
```

**Root Cause:** Cloudinary upload is failing but returning `undefined` error message.

**Evidence from server startup:**
```
[Cloudinary] Configured with cloud name: undefined
[Cloudinary] Storage configured successfully
```

**Diagnosis:** `CLOUDINARY_URL` or `CLOUDINARY_CLOUD_NAME` environment variable is NOT set in `supabase-migration/.env`.

**Fix Required:**
Add to `supabase-migration/.env`:
```env
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
# OR use single URL format:
CLOUDINARY_URL=cloudinary://api_key:api_secret@cloud_name
```

Copy these values from `rori-hotel/server/.env` (the original MongoDB server environment file).

---

### Issue #2B: POST /api/auth/register → 500 ❌

**Status:** NOT REPRODUCED IN LOGS

**Evidence:** No registration errors in current server log output.

**Recommended Action:** Try registering a new student and capture the actual error log. Enhanced error logging was already added to auth.js in previous fix (BUG_FIX_RATE_LIMITING_AND_NOTIFICATIONS.md).

---

### Issue #2C: POST /api/feedback → 500 ❌

**Status:** SUPABASE API CONNECTION ISSUE (ECONNRESET)

**Server Log:**
```
Error submitting student feedback: {
  message: 'TypeError: fetch failed',
  details: 'TypeError: fetch failed\n' +
    '\n' +
    'Caused by: Error: read ECONNRESET (ECONNRESET)\n' +
    'Error: read ECONNRESET\n' +
    '    at TLSWrap.onStreamRead (node:internal/stream_base_commons:216:20)',
  hint: '',
  code: ''
}
POST /api/feedback 500 5347.451 ms - 35
```

**Root Cause:** Network connection to Supabase API was reset/dropped during the request. This took 5.3 seconds before failing.

**Diagnosis:** This is a transient network error, NOT a code bug. Possible causes:
1. Supabase API temporarily unavailable
2. Network timeout (5.3 seconds is suspiciously long)
3. Request payload too large
4. Rate limiting at Supabase level (different from our server rate limiting)

**Recommended Fixes:**
1. Add retry logic with exponential backoff
2. Increase timeout configuration
3. Add better error handling to return user-friendly message
4. Check Supabase dashboard for API quotas/limits

**Temporary Workaround:** Retry the feedback submission - network errors are usually transient.

---

### Issue #2D: GET /api/journal/my-entries → 500 ❌

**Status:** SQL SCHEMA MISMATCH - Column Doesn't Exist

**Server Log:**
```
[Journal] Error retrieving entries: {
  code: '42703',
  details: null,
  hint: null,
  message: 'column journal_entries.date does not exist'
}
GET /api/journal/my-entries 500 1468.856 ms - 53
```

**Root Cause:** journal.js is trying to SELECT a column called `date`, but the actual table schema has `entry_date` or `created_at`.

**Fix Required:** Check journal.js query and verify against actual journal_entries table schema.

**Diagnosis:** This is a field name mismatch bug - journal.js is using wrong column names.

---

## BONUS FINDING: Notification Type Enum Issue

**Not a 500 error, but found in logs:**

```
[Notification] Error creating database notification: {
  code: '22P02',
  details: null,
  hint: null,
  message: 'invalid input value for enum notification_type: "unban"'
}
```

**Root Cause:** The `notification_type` enum doesn't include "unban" as a valid value.

**Current enum values (from 001_extensions_and_enums.sql):**
```sql
CREATE TYPE notification_type AS ENUM ('general', 'approval', 'rejection', 'score', 'rotation', 'message', 'application');
```

**Missing values:**
- 'unban'
- Possibly others

**Fix Required:** Create a migration to add missing enum values:
```sql
-- 008_add_notification_types.sql
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'unban';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'ban';
-- Add any other missing types
```

---

## Summary Table

| Issue | Type | Status | Root Cause | Fix Complexity |
|-------|------|--------|------------|----------------|
| POST /api/scores 404 | 404 | ❓ Not reproduced | Unknown - need frontend URL check | TBD |
| GET /api/applications/:id 404 | 404 | 🔍 Frontend/cache | MongoDB ID in URL, not UUID | Low - Clear cache |
| GET /api/messages/thread/hr 404 | 404 | 🔍 Route ordering | Route exists but returns 404 | Medium - Check route order |
| PUT /api/users/profile 500 | 500 | ✅ Diagnosed | Cloudinary env vars missing | Low - Add env vars |
| POST /api/auth/register 500 | 500 | ❓ Not reproduced | Unknown - need logs | TBD |
| POST /api/feedback 500 | 500 | ✅ Diagnosed | Supabase network timeout | Medium - Add retry logic |
| GET /api/journal/my-entries 500 | 500 | ✅ Diagnosed | SQL column name mismatch | Low - Fix query |
| Notification enum error | Warning | ✅ Diagnosed | Missing 'unban' in enum | Low - Add enum value |

---

## Immediate Action Items

### High Priority (Blocking User Flows)
1. **Fix journal.js SQL query** - Change `date` column to correct name
2. **Add Cloudinary env vars** - Copy from original MongoDB server .env
3. **Investigate messages.js 404** - Check route order and exports

### Medium Priority (Transient/Workarounds Exist)
4. **Add notification enum values** - Create migration 008
5. **Add retry logic to feedback.js** - Handle ECONNRESET gracefully
6. **Test POST /api/scores** - Verify supervisor score submission works

### Low Priority (Likely User Error/Cache)
7. **Clear browser cache** - Test applications/:id with fresh UUID
8. **Test registration** - Try POST /api/auth/register with fresh data

---

## Files to Investigate/Fix

1. `supabase-migration/.env` - Add Cloudinary configuration
2. `supabase-migration/routes/journal.js` - Fix column name in SQL query
3. `supabase-migration/routes/messages.js` - Check route order and exports
4. `supabase-migration/routes/feedback.js` - Add error handling and retry logic
5. `supabase-migration/sql/008_add_notification_types.sql` - Create new migration for enum values
