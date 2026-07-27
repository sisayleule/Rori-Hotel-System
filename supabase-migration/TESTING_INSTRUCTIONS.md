# Testing Instructions - Three Critical Items

**Date:** 2026-07-23  
**Server Status:** ✅ Running on port 5001 with Cloudinary and debug logging enabled

---

## 1. TEST CLOUDINARY (Profile Photo Upload) ✅ READY

**What was fixed:**
- Added Cloudinary credentials to `supabase-migration/.env`:
  - CLOUDINARY_CLOUD_NAME=ddcdwdusw
  - CLOUDINARY_API_KEY=575186247735916
  - CLOUDINARY_API_SECRET=SAuwevU-QbF2bsq82SlBmBtDDH4
  - CLOUDINARY_UPLOAD_PRESET=rorihotel

**Server startup now shows:**
```
[Cloudinary] Configured with cloud name: ddcdwdusw ✅ (was "undefined" before)
```

**How to test:**
1. Go to http://localhost:3000/ and log in as any user (HR, student, supervisor)
2. Navigate to Settings/Profile page
3. Try uploading a profile photo
4. **Expected:** Photo uploads successfully to Cloudinary
5. **Check server logs for:** Success message or detailed error (no longer "undefined")

**If it fails:**
- Check server console for the NEW detailed error logs
- Report the actual error message/stack trace

---

## 2. TEST /thread/hr ROUTE (Student Messages) 🔍 NEED LOGS

**What was added:**
- Comprehensive debug logging to messages.js /thread/hr handler
- Logging to authMiddleware.js requireRole function
- Logs show: URL, user ID, role, HR lookup result, query details, error details

**Suspected Root Cause:**
The HR user lookup query uses `.single()` which throws an error if:
- Zero HR users exist in database → returns 404 "HR account not found"
- Multiple HR users exist in database → .single() fails

**How to test:**
1. Log in as a STUDENT account at http://localhost:3000/
2. Navigate to Messages page
3. Try to open/view the HR message thread
4. **Watch the server console output**

**What to look for in logs:**
```
[/thread/hr] ======================================== 
[/thread/hr] Route handler ENTERED                    ← Does this appear?
[requireRole] Access GRANTED: userId=..., role=student ← Does this appear?
[/thread/hr] HR lookup result: { hrUser, hrError }    ← What is hrError?
[/thread/hr] HR user NOT FOUND - returning 404        ← Does this appear?
```

**Expected scenarios:**

**Scenario A: Route handler never entered**
- Log shows: `Authenticated request: userId=...` 
- Log does NOT show: `[/thread/hr] Route handler ENTERED`
- **Meaning:** Middleware blocking request before reaching handler

**Scenario B: HR user not found**
- Log shows: `[/thread/hr] Route handler ENTERED`
- Log shows: `[/thread/hr] HR user NOT FOUND - returning 404`
- **Meaning:** No HR user exists in database OR .single() query failed

**Scenario C: Other error**
- Log shows route entered but crashes somewhere else
- Look for specific error details in logs

**PASTE THE COMPLETE LOG OUTPUT HERE** after reproducing the 404 error.

---

## 3. TEST MONGODB ID FORMAT (Applications API) 🔍 NEED CURL OUTPUT

**What to check:**
Is the /api/applications endpoint returning real UUIDs or MongoDB-style 24-character hex IDs?

**How to test:**
1. Log in as HR at http://localhost:3000/
2. Open Browser DevTools → Application tab → Local Storage → http://localhost:3000
3. Find the `authToken` (or `token` or similar) key and copy its value
4. Open a PowerShell terminal and run:

```powershell
$token = "PASTE_YOUR_TOKEN_HERE"
$response = Invoke-RestMethod -Uri "http://localhost:5001/api/applications" -Headers @{Authorization="Bearer $token"}
$response | ConvertTo-Json -Depth 5
```

**What to look for in the response:**

**Good (UUIDs):**
```json
[
  {
    "id": "6542f01c-3d20-439f-b821-1aa1799c6d17",    ← 36 chars with dashes (UUID)
    "_id": "6542f01c-3d20-439f-b821-1aa1799c6d17",   ← Same UUID
    "userId": { ... },
    "universityName": "..."
  }
]
```

**Bad (MongoDB IDs):**
```json
[
  {
    "id": "6a5f84a21d9889c077f723bf",    ← 24 chars, no dashes (MongoDB ObjectId)
    "_id": "6a5f84a21d9889c077f723bf",
    "userId": { ... }
  }
]
```

**If you see MongoDB IDs:**
This is a REAL server-side bug, not browser cache. It means either:
- Data was never migrated (still using MongoDB somehow)
- A mock/fallback layer is serving old data
- Frontend is reading from wrong source

**PASTE THE COMPLETE JSON OUTPUT HERE.**

---

## Summary of Actions

✅ **Cloudinary:** Fixed - test profile photo upload  
🔍 **Messages /thread/hr:** Debug logging added - reproduce error and paste logs  
🔍 **Applications IDs:** Need curl test - paste JSON output

---

## Current Server Status

**Port:** 5001  
**Cloudinary:** ✅ Configured (ddcdwdusw)  
**Debug Logging:** ✅ Enabled  
**Journal Fix:** ✅ Applied (entry_date column)  
**Rate Limiting:** ✅ Removed  
**Notification _id:** ✅ Fixed  
**Applications _id:** ✅ Fixed  
**Users _id:** ✅ Fixed

**Ready for testing!** 🚀
