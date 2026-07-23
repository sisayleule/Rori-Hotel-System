# Frontend Lock - DO NOT TOUCH

## Absolute Rule for All 6 Phases

**The `rori-hotel/client` folder is completely OFF-LIMITS for the entire duration of this migration.**

This includes every single file and feature:

### React Components - DO NOT TOUCH
- All page components (Login, Register, Dashboard, etc.)
- All shared components (Sidebar, Navbar, DashboardLayout, etc.)
- All context providers (AuthContext, etc.)
- All utility files (api.js, etc.)

### Styling - DO NOT TOUCH
- All CSS files
- All Tailwind configuration
- All inline styles
- All className definitions

### Assets - DO NOT TOUCH
- Images
- Icons
- Fonts
- Static files

### WelcomePage Animation - ABSOLUTELY DO NOT TOUCH
This is the cinematic landing page with:
- 🌍 3D spinning globe
- 🧭 Animated compass
- ✨ Particle effects
- 📜 Parallax scrolling
- 🌐 Multi-language support (English/Amharic/Oromo)
- 🎨 Complex SVG animations
- 🎭 Smooth transitions

**This animation is working perfectly and is extremely fragile. Do not touch a single line.**

### Dashboard Layouts - DO NOT TOUCH
- Student dashboard
- HR dashboard
- Supervisor dashboard
- College manager dashboard (Phase 1 work)
- All navigation
- All responsive layouts
- All mobile hamburger menu code

### Configuration Files - DO NOT TOUCH
- package.json
- vite.config.js
- tailwind.config.js
- postcss.config.js
- .env files

## What IS Allowed: API Contract Matching

The **ONLY** thing that matters for the frontend is the **API contract**:

### API URLs Must Stay Identical
```
✅ ALLOWED: Keep /api/auth/login exactly as is
❌ FORBIDDEN: Change to /api/v2/auth/login
```

### Request Body Shapes Must Stay Identical
```javascript
// ✅ ALLOWED: Accept the same fields
{
  "email": "student@example.com",
  "password": "pass123"
}

// ❌ FORBIDDEN: Require new fields
{
  "email": "student@example.com",
  "password": "pass123",
  "clientVersion": "2.0" // ❌ NEW FIELD - BREAKS FRONTEND
}
```

### Response Shapes Must Stay Identical
```javascript
// ✅ ALLOWED: Return the exact same fields
{
  "message": "login successful",
  "token": "jwt_token_here",
  "role": "student",
  "userId": "507f1f77bcf86cd799439011",
  "fullName": "John Doe",
  "email": "john@example.com"
}

// ❌ FORBIDDEN: Change field names or structure
{
  "status": "success", // ❌ CHANGED "message" to "status"
  "authToken": "jwt_token_here", // ❌ CHANGED "token" to "authToken"
  "user": { // ❌ NESTED STRUCTURE - BREAKS FRONTEND
    "role": "student",
    "id": "507f1f77bcf86cd799439011"
  }
}
```

### Status Codes Must Stay Identical
```
✅ ALLOWED: Return 200 for success, 401 for unauthorized, 400 for validation errors
❌ FORBIDDEN: Change 200 to 201, or 401 to 403
```

## Why This Rule Exists

### 1. Frontend is Working Perfectly
The frontend code is tested, stable, and trusted by users. The WelcomePage animation alone has thousands of lines of carefully tuned code. Breaking it would be catastrophic.

### 2. Migration is Backend-Only
This migration is about moving from MongoDB to Supabase **on the backend**. The frontend should never know this change happened.

### 3. Testing is Simpler
If the frontend never changes, we only need to test the backend. Any frontend bugs would be new bugs introduced by changing working code unnecessarily.

### 4. Rollback is Easier
If something goes wrong and we need to rollback, we only revert backend changes. The frontend stays the same in both directions.

### 5. Risk Reduction
Every line of code changed is a line of code that could break. By locking the frontend, we eliminate an entire category of risk.

## What to Do If Frontend Changes Seem Necessary

**STOP IMMEDIATELY and ask the user first.**

Common scenarios and solutions:

### Scenario 1: "The new Supabase response looks slightly different"
❌ BAD: Change frontend to match new response  
✅ GOOD: Change backend route to match old response format

### Scenario 2: "Supabase uses UUIDs instead of MongoDB ObjectIds"
❌ BAD: Change frontend to handle UUIDs  
✅ GOOD: Backend converts UUIDs to string format matching ObjectId format

### Scenario 3: "Supabase has a better way to handle this"
❌ BAD: Refactor frontend to use new Supabase features  
✅ GOOD: Backend hides Supabase details and maintains old API contract

### Scenario 4: "But this frontend code could be improved"
❌ BAD: Improve it during migration  
✅ GOOD: Make a note to improve it **after** migration is complete and stable

## Testing the Frontend

The frontend should be tested **without modifications**:

```bash
# ✅ ALLOWED: Test that existing frontend still works
npm run dev

# ✅ ALLOWED: Click through all pages and features
# ✅ ALLOWED: Verify animations still work
# ✅ ALLOWED: Test on mobile devices

# ❌ FORBIDDEN: Edit any file in rori-hotel/client
# ❌ FORBIDDEN: Install new npm packages
# ❌ FORBIDDEN: Update dependencies
```

## Exception: Critical Bug Fixes

If a **critical bug** is discovered in the frontend during migration (unrelated to the migration itself), such as:
- Security vulnerability
- Data corruption
- Complete feature failure

**STOP the migration, fix the bug on main branch, deploy the fix, then resume migration.**

Do not mix bug fixes with migration work.

## Summary

```
rori-hotel/client = 🔒 LOCKED
rori-hotel/server/routes = ✅ Can be replaced in Phase 6 only
rori-hotel/server/models = 🔒 LOCKED (not needed with Supabase)
rori-hotel/server/server.js = ✅ Can be modified in Phase 6 only

API contract = ✅ MUST MATCH EXACTLY
```

## Verification Checklist

Before Phase 6 cutover:
- [ ] Every API endpoint URL is identical
- [ ] Every request body shape is identical
- [ ] Every response shape is identical
- [ ] Every status code is identical
- [ ] Frontend runs without modifications
- [ ] All animations work (especially WelcomePage)
- [ ] Mobile responsive features work (hamburger menu, etc.)
- [ ] No files in `rori-hotel/client` have been modified

---

**If in doubt, ask first. Never touch the frontend without explicit approval.**

**Last Updated:** 2026-07-22  
**Rule Status:** 🔒 ACTIVE FOR ALL 6 PHASES
