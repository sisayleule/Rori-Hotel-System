# Phase 4: Authentication Token Strategy

## Current MongoDB Implementation

### Token Generation (rori-hotel/server/routes/auth.js)
```javascript
const authenticationPayload = {
  userId: userAccount._id,
  role: userAccount.role
};

const authenticationToken = jwt.sign(
  authenticationPayload,
  process.env.JWT_SECRET,
  { expiresIn: '7d' }
);

// Response sent to frontend:
{
  message: "login successful",
  token: authenticationToken,  // ← JWT signed with JWT_SECRET
  role: userAccount.role,
  userId: userAccount._id,
  // ... other fields
}
```

### Token Verification (rori-hotel/server/middleware/authMiddleware.js)
- Frontend sends: `Authorization: Bearer <token>`
- Backend verifies with: `jwt.verify(token, process.env.JWT_SECRET)`
- Extracts `userId` and `role` from payload

---

## Supabase Authentication Options

### Option A: Continue Using JWT (RECOMMENDED ✅)

**Strategy:**
1. New `/api/auth/login` calls `supabase.auth.signInWithPassword(email, password)`
2. **Ignore Supabase's session token** (don't send it to frontend)
3. Generate our own JWT token exactly like MongoDB version:
   ```javascript
   const authenticationToken = jwt.sign(
     { userId: supabaseUser.id, role: supabaseUser.user_metadata.role },
     process.env.JWT_SECRET,
     { expiresIn: '7d' }
   );
   ```
4. Return this JWT in the `token` field (identical response shape)
5. Middleware continues using `jwt.verify()` exactly as before

**Pros:**
- ✅ **Zero frontend changes required**
- ✅ Token format identical to MongoDB version
- ✅ Existing middleware works unchanged
- ✅ Frontend auth interceptors work unchanged
- ✅ Same secret key (`JWT_SECRET`) continues working

**Cons:**
- ⚠️ Not using Supabase's built-in token management
- ⚠️ RLS policies won't automatically see the user (need to set session manually)

**Implementation Notes:**
- When making Supabase queries, use `supabase.auth.setSession()` with the Supabase token OR use service role key
- RLS policies use helper functions like `get_user_id_from_request()` which we control
- Middleware can extract `userId` from JWT and pass to RLS context

---

### Option B: Use Supabase Tokens (NOT RECOMMENDED ❌)

**Strategy:**
1. New `/api/auth/login` calls `supabase.auth.signInWithPassword()`
2. Return Supabase's `session.access_token` in the `token` field
3. Update middleware to verify Supabase JWT format
4. RLS automatically works with Supabase tokens

**Pros:**
- ✅ Native Supabase token management
- ✅ RLS automatically sees authenticated user
- ✅ Token refresh handled by Supabase

**Cons:**
- ❌ **Requires frontend changes** (different token refresh flow)
- ❌ Different token format (Supabase JWT vs our JWT)
- ❌ Middleware must change verification logic
- ❌ Different expiry handling
- ❌ **Breaks the "zero frontend changes" requirement**

---

## Decision: Option A (Custom JWT)

**Rationale:**
1. **Requirement:** "Confirm this doesn't require touching any frontend auth-handling code"
2. Frontend already handles:
   - Storing token from `/api/auth/login` response
   - Sending `Authorization: Bearer <token>` on every request
   - Token refresh/expiry handling
3. By keeping JWT format identical, frontend sees **no difference**
4. Middleware continues working identically

---

## Implementation Details for Option A

### Login Flow
```javascript
// supabase-migration/routes/auth.js

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Step 1: Authenticate with Supabase
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    
    if (error) {
      return res.status(401).json({ message: "invalid email or password" });
    }
    
    // Step 2: Get user details from public.users table
    const { data: userData } = await supabase
      .from('users')
      .select('*')
      .eq('id', data.user.id)
      .single();
    
    // Step 3: Generate OUR JWT token (not Supabase's)
    const authenticationToken = jwt.sign(
      { 
        userId: userData.id,
        role: userData.role 
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    // Step 4: Return response in EXACT MongoDB format
    res.status(200).json({
      message: "login successful",
      token: authenticationToken,  // ← Our JWT, not Supabase's
      role: userData.role,
      userId: userData.id,
      fullName: userData.full_name,  // ← Transform snake_case to camelCase
      email: userData.email,
      profilePhoto: userData.profile_photo || "",
      photoLocked: userData.photo_locked || false,
      notifications: {
        email: userData.email_notifications,
        message: userData.message_alerts,
        // ... transform other notification fields
      },
      createdAt: userData.created_at
    });
    
  } catch (err) {
    res.status(500).json({ message: "something went wrong" });
  }
});
```

### Middleware Strategy
```javascript
// supabase-migration/routes/middleware/authMiddleware.js

const jwt = require('jsonwebtoken');

const protect = (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ message: 'Not authorized, no token' });
    }
    
    // Verify OUR JWT token (same as MongoDB version)
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Attach user info to request (same format as before)
    req.user = {
      id: decoded.userId,
      userId: decoded.userId,
      role: decoded.role
    };
    
    next();
  } catch (error) {
    res.status(401).json({ message: 'Not authorized, token failed' });
  }
};
```

### RLS Context Helper
```javascript
// When querying Supabase with user context
const { data, error } = await supabase
  .from('students')
  .select('*')
  .eq('user_id', req.user.userId);  // Use userId from JWT

// RLS policies check: auth.uid() = user_id
// We pass userId explicitly in queries, RLS sees it via service role queries
```

---

## Critical Confirmation

### Frontend Auth Code (NO CHANGES NEEDED ✅)

**Current Frontend Flow:**
1. User logs in → sends POST `/api/auth/login` with email/password
2. Backend responds with `{ token: "...", role: "...", ... }`
3. Frontend stores token in localStorage/state
4. Frontend sends `Authorization: Bearer <token>` on all requests
5. Backend middleware verifies token and allows/denies access

**New Supabase Flow:**
1. User logs in → sends POST `/api/auth/login` with email/password ← **Same**
2. Backend responds with `{ token: "...", role: "...", ... }` ← **Same format**
3. Frontend stores token in localStorage/state ← **Same**
4. Frontend sends `Authorization: Bearer <token>` on all requests ← **Same**
5. Backend middleware verifies token and allows/denies access ← **Same logic**

**Difference:** Backend generates JWT ourselves instead of MongoDB generating it. Frontend **never knows the difference**.

---

## RLS Policy Compatibility

### Critical Confirmation: Service Role Key Usage

**YES - All Supabase queries in Phase 4 routes will use the SERVICE ROLE KEY.**

```javascript
// Every route file will import:
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY  // ← BYPASSES RLS
);
```

**Consequence:** RLS policies from Phase 2 **WILL NOT BE ENFORCED** by the backend routes.

**Why:** Because we're using custom JWT tokens (not Supabase auth tokens), Supabase's RLS layer has no context about which user is authenticated. Using service role key bypasses RLS entirely.

---

### Authorization Strategy: Manual Enforcement in Routes

**Every single authorization check must be manually re-implemented in route logic**, exactly duplicating what the current Express routes do.

**Authorization checks required:**

1. **Role-based access control:**
   ```javascript
   // HR-only routes
   if (req.user.role !== 'hr') {
     return res.status(403).json({ message: 'Access denied' });
   }
   
   // Student-only routes
   if (req.user.role !== 'student') {
     return res.status(403).json({ message: 'Access denied' });
   }
   
   // Supervisor-only routes
   if (!req.user.role.startsWith('supervisor_')) {
     return res.status(403).json({ message: 'Access denied' });
   }
   ```

2. **Student accessing own data:**
   ```javascript
   // Get student record
   const { data: student } = await supabase
     .from('students')
     .select('*')
     .eq('user_id', req.user.userId)  // ← Manual filter by userId
     .single();
   
   if (!student) {
     return res.status(404).json({ message: 'Student not found' });
   }
   ```

3. **College manager scoped to their college:**
   ```javascript
   // Get results for college manager's students only
   const { data: results } = await supabase
     .from('final_results')
     .select(`
       *,
       students!inner(college_manager_id)
     `)
     .eq('students.college_manager_id', req.user.userId);  // ← Manual scope
   ```

4. **Result visibility gate (both isPublished AND resultPublishedByCollege):**
   ```javascript
   // See detailed example below
   ```

---

### Detailed Example: results.js with resultPublishedByCollege Gate

**Current MongoDB Implementation:**
```javascript
// rori-hotel/server/routes/students.js - GET /my-results
const student = await Student.findOne({ userId });
const result = await FinalResult.findOne({ studentId: student._id });

// Gate check
if (!result || !result.isPublished) {
  return res.status(404).json({ message: 'No published results found' });
}

// Additional college manager gate (implicit in current implementation)
if (student.collegeName && !student.resultPublishedByCollege) {
  return res.status(404).json({ message: 'Results not yet published by your college' });
}
```

**New Supabase Implementation:**
```javascript
// supabase-migration/routes/students.js - GET /my-results

router.get('/my-results', protect, requireRole('student'), async (req, res) => {
  try {
    const userId = req.user.userId;
    
    // Step 1: Get student record with user_id check (manual authorization)
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('id, college_name, result_published_by_college')
      .eq('user_id', userId)  // ← MANUAL: Student can only access own data
      .single();
    
    if (studentError || !student) {
      return res.status(404).json({ message: 'Student profile not found' });
    }
    
    // Step 2: Get final result for this student
    const { data: result, error: resultError } = await supabase
      .from('final_results')
      .select('*')
      .eq('student_id', student.id)  // ← MANUAL: Filter by student ID
      .single();
    
    if (resultError || !result) {
      return res.status(404).json({ message: 'No results found for this student' });
    }
    
    // Step 3: MANUAL GATE ENFORCEMENT - resultPublishedByCollege check
    // Result must pass TWO gates to be visible:
    // Gate 1: isPublished by HR (stored in final_results.published_at)
    if (!result.published_at) {
      return res.status(404).json({ message: 'Results not yet published' });
    }
    
    // Gate 2: resultPublishedByCollege by college manager (if student has college)
    if (student.college_name && !student.result_published_by_college) {
      // Student has a college manager, but manager hasn't published yet
      return res.status(404).json({ 
        message: 'Results not yet published by your college manager' 
      });
    }
    
    // Both gates passed - return result
    return res.status(200).json(toCamelCase(result));
    
  } catch (error) {
    console.error('Error fetching results:', error);
    return res.status(500).json({ message: 'Server error' });
  }
});
```

**Gate Logic Breakdown:**

1. **HR publishes result:** Sets `final_results.published_at = NOW()`
2. **College manager publishes:** Sets `students.result_published_by_college = true`
3. **Student visibility requires BOTH:**
   - `final_results.published_at IS NOT NULL` (HR gate)
   - `students.result_published_by_college = true` (College manager gate)
   - **OR** student has no college (`students.college_name = ''` or `NULL`)

**This exactly duplicates the MongoDB behavior, but enforced manually in the route instead of by RLS.**

---

### RLS Policies from Phase 2: Purpose

**Question:** If backend routes bypass RLS, why did we create RLS policies in Phase 2?

**Answer:** RLS policies serve as a **safety net** for:
1. **Future direct database access** (mobile app, analytics dashboard, etc.)
2. **Protection against SQL injection** or query manipulation
3. **Defense in depth** - if backend auth fails, RLS catches it
4. **Testing and verification** (Phase 3 RLS tests proved policies work)

**Backend routes are trusted intermediaries** that bypass RLS but manually enforce the same authorization logic.

---

### Manual Authorization Checklist

Every route file must implement:

- [ ] `protect` middleware checks JWT and extracts `req.user.userId` and `req.user.role`
- [ ] `requireRole()` middleware checks role matches expected value
- [ ] Manual `.eq('user_id', req.user.userId)` filters for student data access
- [ ] Manual `.eq('id', req.user.userId)` filters for user accessing own user record
- [ ] Manual college manager scoping via `college_manager_id` joins
- [ ] Manual `resultPublishedByCollege` gate for result visibility
- [ ] Manual `isApprovedForGrading` gate for supervisor score submission
- [ ] Manual supervisor department matching (supervisor_fo sees only Front Office students)

**This is NOT automated by RLS - every authorization check is explicit route code.**

---

## Summary

**Answer to Critical Question:**

> "will the new /api/auth/login route return the Supabase session access_token as-is (meaning the frontend's existing fetch/axios interceptor code needs zero changes since it already just forwards whatever token it received), or does something else need to change?"

**Answer:** The new `/api/auth/login` will **NOT** return Supabase's `access_token`. Instead, it will:
1. Use Supabase to verify credentials
2. Generate **our own JWT** (identical format to MongoDB version)
3. Return this JWT in the `token` field

**Result:** Frontend code needs **ZERO changes**. The token format, response shape, and auth flow remain 100% identical to the MongoDB version.

---

**Status:** ✅ Auth strategy confirmed - ready to implement Phase 4 routes


---

### Additional Example: College Manager Results List

**Route:** GET /api/students/college-results (College Manager viewing their students' results)

```javascript
// supabase-migration/routes/students.js

router.get('/college-results', protect, requireRole('college_manager'), async (req, res) => {
  try {
    const collegeManagerId = req.user.userId;
    
    // Step 1: Get all students managed by this college manager
    // MANUAL AUTHORIZATION: Filter by college_manager_id
    const { data: students, error: studentsError } = await supabase
      .from('students')
      .select('id, user_id')
      .eq('college_manager_id', collegeManagerId);  // ← MANUAL SCOPE
    
    if (studentsError) {
      throw studentsError;
    }
    
    if (!students || students.length === 0) {
      return res.status(200).json([]);
    }
    
    const studentIds = students.map(s => s.id);
    
    // Step 2: Get results for these students only
    // MANUAL AUTHORIZATION: Filter by student IDs in our scope
    const { data: results, error: resultsError } = await supabase
      .from('final_results')
      .select(`
        *,
        students!inner(
          id,
          user_id,
          result_published_by_college,
          users!inner(full_name, email)
        )
      `)
      .in('student_id', studentIds)  // ← MANUAL SCOPE
      .not('published_at', 'is', null);  // Only HR-published results
    
    if (resultsError) {
      throw resultsError;
    }
    
    // Step 3: Transform and return
    return res.status(200).json(results.map(toCamelCase));
    
  } catch (error) {
    console.error('Error fetching college results:', error);
    return res.status(500).json({ message: 'Server error' });
  }
});
```

**Authorization Enforced Manually:**
1. ✅ College manager role verified by middleware
2. ✅ Students filtered by `college_manager_id = req.user.userId`
3. ✅ Results filtered by `student_id IN (managed student IDs)`
4. ✅ Only HR-published results shown (`published_at IS NOT NULL`)

**RLS is NOT enforcing this - the route code is.**

---

## Summary: Explicit Confirmation

### Service Role Key Usage
**CONFIRMED:** All Supabase queries use `SUPABASE_SERVICE_ROLE_KEY` which **BYPASSES RLS POLICIES ENTIRELY**.

### Authorization Enforcement
**CONFIRMED:** Every authorization check (role-based access, data scoping, visibility gates) must be **MANUALLY RE-IMPLEMENTED** in each route's code, exactly duplicating the current Express middleware and route logic.

### resultPublishedByCollege Gate
**CONFIRMED:** This gate is **MANUALLY ENFORCED** in route code by:
1. Checking `final_results.published_at IS NOT NULL` (HR published)
2. Checking `students.result_published_by_college = true` (College manager published)
3. Returning 404 if either gate fails
4. Only returning result if both gates pass (or student has no college)

### RLS Policies from Phase 2
**CONFIRMED:** RLS policies remain active for **direct database access** (future apps, admin tools) but are **NOT USED** by Phase 4 backend routes. They serve as defense-in-depth, not primary authorization.

**This approach is identical to the current MongoDB implementation**, where Express routes manually enforce all authorization logic, and MongoDB has no built-in RLS equivalent.

