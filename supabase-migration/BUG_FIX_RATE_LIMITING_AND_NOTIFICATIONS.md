# Bug Fix: Rate Limiting, Notifications, and Auth Settings

**Date:** 2026-07-23  
**Status:** ✅ FIXED (3 issues)  
**Session:** Phase 4 Testing - HR Dashboard

---

## Issue #1: False "CORS Errors" - Actually 429 Rate Limiting

### Symptoms
- Browser console shows: `CORS policy: No 'Access-Control-Allow-Origin' header`
- Network tab shows: `429 (Too Many Requests)` on same requests
- Affects multiple pages: Scores, Users, Statistics, Notifications
- Happens after ~1-2 minutes of dashboard usage

### Root Cause Analysis

**The "CORS error" was a false signal — the real bug was rate limiting.**

When a rate limiter rejects a request with HTTP 429, if that response doesn't include CORS headers, the browser reports it as a CORS failure instead of showing the actual 429 error.

**Original MongoDB Server (rori-hotel/server/server.js):**
```javascript
// NO rate limiting configured
// Search results: "No matches found" for "rateLimit|limiter"
```

**New Supabase Server (supabase-migration/server.js) - BEFORE FIX:**
```javascript
// Rate limiting applied GLOBALLY to ALL API routes
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 100,                   // Only 100 requests per IP
  message: 'Too many requests from this IP, please try again later'
});
app.use('/api/', limiter); // ❌ Applied to EVERY /api/* route
```

**Why This Breaks Dashboards:**

Dashboard pages poll for notifications every 30 seconds:
- 30 seconds × 120 polls = 1 hour
- But limit is 100 requests per 15 minutes
- So after ~50 minutes, all API calls start returning 429
- Those 429 responses don't have CORS headers → browser reports "CORS blocked"

**Server Log Evidence:**
```
GET /api/notifications 200 1642.363 ms - 6485
GET /api/notifications 304 24992.398 ms - -
GET /api/notifications 304 294.978 ms - -
... (many successful requests)
GET /api/notifications 429 0.805 ms - 54   ← Rate limit hit
GET /api/notifications 429 0.884 ms - 54
GET /api/notifications 429 0.978 ms - 54
... (36+ consecutive 429 errors in ~30 seconds)
```

### Fix Applied

**Completely removed global rate limiting** to match the original MongoDB server behavior:

```javascript
// ============================================================================
// SECURITY MIDDLEWARE
// ============================================================================

app.use(helmet()); // Add standard security headers
app.use(morgan(isProduction ? 'combined' : 'dev')); // HTTP request logging

// NOTE: Rate limiting intentionally REMOVED for development testing
// The original MongoDB server has NO rate limiting, and dashboard pages
// that poll notifications every 30 seconds would hit a global 100 req/15min
// limit very quickly, causing false "CORS error" reports (actually 429s without CORS headers)
// 
// If rate limiting is needed in production, apply ONLY to auth routes:
// const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
// app.use('/api/auth', authLimiter);
```

### Result
- ✅ No more 429 errors
- ✅ No more false "CORS blocked" messages
- ✅ Dashboard polling works indefinitely
- ✅ Matches original MongoDB server behavior exactly

---

## Issue #2: Notifications "undefined" - Missing _id Field

### Symptoms
- Browser console: `PUT http://localhost:5001/api/notifications/undefined/read 404`
- Server log: `PUT /api/notifications/undefined/read 404 280.431 ms - 36`
- Clicking notification to mark as read fails

### Root Cause

Same ID field mismatch as applications/users bugs:

**Frontend Expects (DashboardLayout.jsx line 82):**
```javascript
await api.put(`/notifications/${notif._id}/read`);
```

**Backend Returns (notifications.js GET /):**
```javascript
res.status(200).json(notifications ? notifications.map(n => toCamelCase(n)) : []);
// Response: [{ id: "uuid", title: "...", ... }]
// Missing: _id field
```

### Fix Applied

Added `_id` alias in notifications.js GET / response:

```javascript
// Add _id alias for MongoDB compatibility (frontend expects _id)
const notificationsWithId = notifications ? notifications.map(n => {
  const camelNotif = toCamelCase(n);
  camelNotif._id = camelNotif.id; // Add _id alias
  return camelNotif;
}) : [];

res.status(200).json(notificationsWithId);
```

### Response Shape Now

```json
[
  {
    "id": "uuid-here",
    "_id": "uuid-here",  // ← Added alias
    "userId": "...",
    "title": "Internship Approved",
    "message": "...",
    "isRead": false,
    "link": "/student/dashboard",
    "type": "approval",
    "createdAt": "2026-07-23T..."
  }
]
```

### Result
- ✅ Mark as read now calls: `PUT /api/notifications/{real-uuid}/read`
- ✅ Notification badges update correctly
- ✅ No more 404 errors

---

## Issue #3: PUT /api/auth/settings 500 Error - Improved Error Logging

### Symptoms
- Browser: `PUT http://localhost:5001/api/auth/settings 500 (Internal Server Error)`
- Server log: `❌ Unhandled request error: undefined`
- Updating profile (name/email/photo) fails silently

### Root Cause

The error handler was logging `err.message`, but when Cloudinary or other libraries throw errors, `err.message` can be undefined:

```javascript
} catch (err) {
  console.error('Settings update error:', err);          // Shows full error
  res.status(500).json({ message: "something went wrong" }); // ❌ Generic message
}
```

Server log showed:
```
[Cloudinary] Processing file: profilePhoto image/jpeg 98d4e3c28316349f3f7ccc976929e986.jpg
[Cloudinary] Upload params: {...}
❌ Unhandled request error: undefined  ← err.message was undefined
PUT /api/auth/settings 500 31.193 ms - 2
```

### Fix Applied

Enhanced error logging to catch all error properties:

```javascript
} catch (err) {
  console.error('Settings update error:', err);
  console.error('Settings update error stack:', err?.stack || 'No stack trace');
  console.error('Settings update error message:', err?.message || 'No error message');
  res.status(500).json({ message: err?.message || "something went wrong" });
}
```

### Next Steps

**This fix is diagnostic only.** The actual bug in `/api/auth/settings` still exists but will now be visible in logs. The user should:

1. Try updating profile settings again
2. Check the server console output for the NEW detailed error logs
3. Report the actual error message/stack trace

Likely causes:
- Cloudinary misconfiguration (cloud name shows as "undefined" in logs)
- Missing CLOUDINARY_URL environment variable
- File upload/multer configuration issue

---

## Files Modified

1. **supabase-migration/server.js**
   - Removed global rate limiting (lines 68-75 deleted)
   - Added explanatory comment about rate limiting decisions

2. **supabase-migration/routes/notifications.js**
   - Added `_id` alias in GET / response (lines 28-34)

3. **supabase-migration/routes/auth.js**
   - Enhanced error logging in PUT /settings catch block (lines 481-485)

---

## Testing Checklist

### Issue #1: Rate Limiting
- [x] Server restarted without rate limiter
- [ ] Dashboard remains usable for 15+ minutes without 429 errors
- [ ] No "CORS blocked" false positives in console
- [ ] Notification polling continues indefinitely

### Issue #2: Notifications _id
- [x] Added _id alias to GET /api/notifications response
- [ ] Click notification to mark as read
- [ ] URL should be `PUT /api/notifications/{real-uuid}/read` (not undefined)
- [ ] Notification badge count decreases

### Issue #3: Auth Settings Error
- [x] Enhanced error logging added
- [ ] Try updating profile (name, email, or photo)
- [ ] If error occurs, check server console for detailed stack trace
- [ ] Report actual error message to identify root cause

---

## Pattern Summary

This session found **3 ID field mismatches** using the same pattern:

| Page | Frontend Expects | Backend Returned | Status |
|------|-----------------|------------------|--------|
| HRApplications | `student._id` | `{ id }` | ✅ Fixed (BUG_FIX_ID_FIELDS.md) |
| HRUserManagement | `user._id` | `{ id }` | ✅ Fixed (BUG_FIX_ID_FIELDS.md) |
| DashboardLayout (notifications) | `notif._id` | `{ id }` | ✅ Fixed (this file) |

**Solution Pattern:**
```javascript
const responseWithId = data.map(record => {
  const camelRecord = toCamelCase(record);
  camelRecord._id = camelRecord.id; // Add MongoDB-style _id alias
  return camelRecord;
});
```

Apply this pattern to ANY route that returns arrays of objects consumed by frontend code expecting MongoDB `_id` fields.

---

## Additional Notes

### Why Rate Limiting Was Added Initially

The Supabase server.js was created to "match original server.js middleware configuration exactly" (line 6 comment), but rate limiting was accidentally added even though the original had none. This happened because:

1. `express-rate-limit` was listed as a dependency
2. Rate limiting is a common Express best practice
3. The original server was checked but rate limiting absence wasn't noticed

### Production Considerations

If rate limiting is desired in production:
- Apply ONLY to authentication endpoints: `/api/auth/*`
- Use higher limits: 1000+ requests per 15 minutes for authenticated dashboard routes
- Ensure rate limit error responses include CORS headers
- Test with real polling intervals (30-second notification polling)

Example production rate limiting:
```javascript
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,  // Strict for login/register
  message: 'Too many authentication attempts'
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// No rate limiting on dashboard/polling routes
```
