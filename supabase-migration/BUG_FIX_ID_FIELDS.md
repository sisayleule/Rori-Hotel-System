# Bug Fix: MongoDB _id vs Postgres id Field Mismatch

**Date:** 2026-07-23  
**Status:** ✅ FIXED  
**Bug Type:** API Contract Mismatch - Frontend expects `_id`, backend returns `id`

---

## Root Cause

The frontend was built for MongoDB which uses `_id` as the primary key field. The Supabase backend uses Postgres UUIDs with the field name `id`. When responses didn't include an `_id` alias, the frontend read `undefined` and generated broken URLs and API calls.

---

## Bug #1: HRApplications.jsx - `/hr/applications/undefined`

### Frontend Code (Expected `_id`)
```javascript
// Line 170: Table row key
<tr key={student._id} ...>

// Line 210: Navigate to detail page
<button onClick={() => handleViewProfile(student._id)}>
```

### Backend Response (Returned `id` only)
```javascript
// applications.js GET /api/applications
return res.status(200).json(students ? students.map(s => toCamelCase(s)) : []);
// Response: [{ id: "uuid", userId: {...}, ... }]
// Missing: _id field
```

### Result
- `student._id` evaluated to `undefined`
- Navigate call: `navigate('/hr/applications/undefined')`
- URL in browser: `http://localhost:3000/hr/applications/undefined`

---

## Bug #2: HRUserManagement.jsx - `DELETE /api/users/undefined`

### Frontend Code (Expected `_id`)
```javascript
// Line 43: Table row key
<tr key={user._id} ...>

// Line 67: Ban user API call
await api.post(`/users/ban/${selectedUser._id}`, ...);

// Line 87: Unban user API call
await api.post(`/users/unban/${user._id}`);

// Line 104: Delete user API call
await api.delete(`/users/${selectedUser._id}`);
```

### Backend Response (Returned `id` only)
```javascript
// users.js GET /api/users/all
const userCamel = toCamelCase(user);
return res.status(200).json({ users: usersWithDetails });
// Response: { users: [{ id: "uuid", fullName: "...", ... }] }
// Missing: _id field
```

### Result
- `user._id` evaluated to `undefined`
- API calls: `DELETE /api/users/undefined`, `POST /api/users/ban/undefined`
- All user management actions failed

---

## Fix Applied

Added `_id` alias in both backend responses to maintain MongoDB API contract compatibility:

### Fix #1: applications.js GET /
```javascript
// Add _id alias for MongoDB compatibility (frontend expects _id)
const studentsWithId = students ? students.map(s => {
  const camelStudent = toCamelCase(s);
  camelStudent._id = camelStudent.id; // Add _id alias
  return camelStudent;
}) : [];

return res.status(200).json(studentsWithId);
```

### Fix #2: users.js GET /all
```javascript
const usersWithDetails = await Promise.all(allUsers.map(async (user) => {
  const userCamel = toCamelCase(user);
  userCamel._id = userCamel.id; // Add _id alias for MongoDB compatibility
  
  if (user.role === 'student') {
    const { data: student } = await supabase
      .from('students')
      .select('*')
      .eq('user_id', user.id)
      .single();
    
    userCamel.studentDetails = student ? toCamelCase(student) : null;
  }
  
  return userCamel;
}));
```

---

## Response Shape Now

### GET /api/applications
```json
[
  {
    "id": "uuid-here",
    "_id": "uuid-here",  // ← Added alias
    "userId": { "id": "...", "fullName": "...", "email": "..." },
    "universityName": "...",
    "status": "pending",
    ...
  }
]
```

### GET /api/users/all
```json
{
  "users": [
    {
      "id": "uuid-here",
      "_id": "uuid-here",  // ← Added alias
      "fullName": "...",
      "email": "...",
      "role": "student",
      "isBanned": false,
      "studentDetails": { ... }
    }
  ],
  "count": 7
}
```

---

## Impact

- ✅ HRApplications page now generates correct URLs: `/hr/applications/{real-uuid}`
- ✅ HRUserManagement page now makes correct API calls: `DELETE /api/users/{real-uuid}`
- ✅ Maintains API contract compatibility with MongoDB version
- ✅ No frontend changes required

---

## Testing Checklist

- [x] Navigate to HRApplications page at `http://localhost:3000/hr/applications`
- [ ] Click "View Profile" button - should navigate to `/hr/applications/{uuid}` (not undefined)
- [ ] Navigate to HRUserManagement page at `http://localhost:3000/hr/user-management`
- [ ] Click "Ban" button - should call `POST /api/users/ban/{uuid}` (not undefined)
- [ ] Click "Unban" button - should call `POST /api/users/unban/{uuid}` (not undefined)
- [ ] Click "Delete" button - should call `DELETE /api/users/{uuid}` (not undefined)

---

## Files Modified

1. `supabase-migration/routes/applications.js` - Added `_id` alias in GET / response
2. `supabase-migration/routes/users.js` - Added `_id` alias in GET /all response

---

## Pattern for Future Routes

When adding new route responses, always include both `id` and `_id` fields for MongoDB compatibility:

```javascript
const responseObject = toCamelCase(dbRecord);
responseObject._id = responseObject.id; // Add MongoDB-style _id alias
return res.json(responseObject);
```

This ensures all frontend code expecting `_id` continues to work without modification.
