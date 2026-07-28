# API Contract - Source of Truth for Phase 4

**This document defines the exact API contract that Phase 4 new routes MUST match.**

Every URL, request body shape, response shape, and status code must remain identical so the frontend never notices the backend changed from MongoDB to Supabase.

---

## Authentication Endpoints (`/api/auth`)

### POST /api/auth/register
**Purpose:** Student registration with file uploads

**Request Body:**
```javascript
{
  fullName: string (required),
  email: string (required),
  password: string (required),
  universityName: string (optional),
  studentIdNumber: string (optional),
  departmentPreference: string (optional),
  phoneNumber: string (optional),
  collegeName: string (optional),
  // Files via multipart/form-data:
  profilePhoto: file (optional),
  internshipLetter: file (optional)
}
```

**Response (201):**
```javascript
{
  message: "registration successful please wait for HR approval",
  studentId: string
}
```

**Errors:**
- 400: Missing required fields or validation errors
- 500: Server error

---

### POST /api/auth/login
**Purpose:** User login for all roles

**Request Body:**
```javascript
{
  email: string (required),
  password: string (required)
}
```

**Response (200):**
```javascript
{
  message: "login successful",
  token: string,
  role: string,
  userId: string,
  fullName: string,
  email: string,
  profilePhoto: string,
  photoLocked: boolean,
  notifications: object,
  createdAt: string (ISO date)
}
```

**Errors:**
- 400: Missing fields
- 401: Invalid credentials
- 403: Account banned (includes banned:true, bannedAt, banReason)
- 500: Server error

---

### PUT /api/auth/settings
**Purpose:** Update user profile settings

**Authentication:** Required (JWT token)

**Request Body:**
```javascript
{
  email: string (optional),
  fullName: string (optional),
  password: string (optional),
  // Files via multipart/form-data:
  profilePhoto: file (optional)
}
```

**Response (200):**
```javascript
{
  message: "Profile updated successfully",
  user: {
    userId: string,
    email: string,
    fullName: string,
    role: string,
    profilePhoto: string
  }
}
```

---

## Application Endpoints (`/api/applications`)

### GET /api/applications
**Purpose:** Get all student applications (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
[
  {
    _id: string,
    userId: {
      _id: string,
      fullName: string,
      email: string,
      role: string
    },
    universityName: string,
    studentIdNumber: string,
    departmentPreference: string,
    phoneNumber: string,
    profilePhoto: string,
    internshipLetter: string,
    status: "pending" | "approved" | "rejected",
    rejectionNote: string,
    startDate: string (ISO date),
    endDate: string (ISO date),
    currentDepartment: string,
    completedDepartments: string[],
    departmentRotationOrder: string[],
    isApprovedForGrading: boolean,
    collegeName: string,
    collegeManagerId: string,
    resultPublishedByCollege: boolean,
    createdAt: string (ISO date),
    updatedAt: string (ISO date)
  }
]
```

---

### GET /api/applications/:id
**Purpose:** Get single student application details (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
{
  _id: string,
  userId: {
    _id: string,
    fullName: string,
    email: string,
    role: string,
    profilePhoto: string
  },
  universityName: string,
  studentIdNumber: string,
  departmentPreference: string,
  phoneNumber: string,
  profilePhoto: string,
  internshipLetter: string,
  status: string,
  rejectionNote: string,
  startDate: string,
  endDate: string,
  currentDepartment: string,
  completedDepartments: string[],
  departmentRotationOrder: string[],
  isApprovedForGrading: boolean,
  createdAt: string,
  updatedAt: string
}
```

---

### PUT /api/applications/:id/approve
**Purpose:** Approve student application and set rotation (HR only)

**Authentication:** Required (HR role)

**Request Body:**
```javascript
{
  startDate: string (ISO date, required),
  endDate: string (ISO date, required),
  departmentRotationOrder: string[] (required, 4 departments),
  currentDepartment: string (required)
}
```

**Response (200):**
```javascript
{
  message: "Application approved successfully"
}
```

---

### PUT /api/applications/:id/reject
**Purpose:** Reject student application (HR only)

**Authentication:** Required (HR role)

**Request Body:**
```javascript
{
  rejectionNote: string (required)
}
```

**Response (200):**
```javascript
{
  message: "Application rejected successfully"
}
```

---

### PUT /api/applications/:id/toggle-grading
**Purpose:** Toggle supervisor grading lock (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
{
  message: "Grading approval toggled successfully",
  isApprovedForGrading: boolean
}
```

---

### PUT /api/applications/:id/next-department
**Purpose:** Move student to next department in rotation (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
{
  message: "Student moved to next department successfully",
  currentDepartment: string,
  completedDepartments: string[]
}
```

---

## Students Endpoints (`/api/students`)

### GET /api/students/profile
**Purpose:** Get authenticated student's own profile

**Authentication:** Required (Student role)

**Response (200):**
```javascript
{
  _id: string,
  userId: string,
  universityName: string,
  studentIdNumber: string,
  departmentPreference: string,
  phoneNumber: string,
  profilePhoto: string,
  internshipLetter: string,
  status: string,
  startDate: string,
  endDate: string,
  currentDepartment: string,
  completedDepartments: string[],
  departmentRotationOrder: string[],
  createdAt: string,
  updatedAt: string
}
```

---

### GET /api/students/:studentId/results
**Purpose:** Get student's final results

**Authentication:** Required

**Response (200):**
```javascript
{
  _id: string,
  studentId: {
    _id: string,
    userId: {
      _id: string,
      fullName: string,
      email: string,
      profilePhoto: string
    },
    universityName: string,
    status: string,
    currentDepartment: string,
    startDate: string,
    endDate: string
  },
  scores: {
    front_office: number,
    housekeeping: number,
    kitchen: number,
    fb_service: number
  },
  totalScore: number,
  averageScore: number,
  certificatePath: string,
  certificateGenerated: boolean,
  publishedAt: string,
  createdAt: string,
  updatedAt: string
}
```

**Errors:**
- 404: "No results found for this student"

---

## Scores Endpoints (`/api/scores`)

### POST /api/scores
**Purpose:** Submit supervisor score for student

**Authentication:** Required (Supervisor role)

**Request Body:**
```javascript
{
  studentId: string (required),
  department: string (required),
  score: number (required, 0-100)
}
```

**Response (201):**
```javascript
{
  message: "Score submitted successfully",
  score: {
    _id: string,
    studentId: string,
    supervisorId: string,
    department: string,
    score: number,
    submittedAt: string
  }
}
```

---

### GET /api/scores/my-students
**Purpose:** Get all students assigned to supervisor's department

**Authentication:** Required (Supervisor role)

**Response (200):**
```javascript
[
  {
    _id: string,
    userId: {
      _id: string,
      fullName: string,
      email: string,
      profilePhoto: string
    },
    universityName: string,
    departmentPreference: string,
    currentDepartment: string,
    status: string,
    isApprovedForGrading: boolean
  }
]
```

---

### GET /api/scores/all
**Purpose:** Get all supervisor scores (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
[
  {
    _id: string,
    studentId: {
      _id: string,
      userId: {
        _id: string,
        fullName: string,
        email: string
      },
      universityName: string,
      status: string
    },
    supervisorId: {
      _id: string,
      fullName: string,
      role: string
    },
    department: string,
    score: number,
    submittedAt: string,
    createdAt: string
  }
]
```

---

## Results Endpoints (`/api/results`)

### GET /api/results/:studentId/certificate
**Purpose:** Download student certificate PDF

**Authentication:** Required

**Response:** PDF file download or redirect to Cloudinary URL

**Errors:**
- 404: "No results found for this student" or "Certificate file not found"

---

### POST /api/results/regenerate-certificate/:studentId
**Purpose:** Regenerate certificate PDF (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
{
  message: "Certificate regenerated successfully",
  certificatePath: string
}
```

---

### POST /api/results/publish
**Purpose:** Publish final results for student (HR only)

**Authentication:** Required (HR role)

**Request Body:**
```javascript
{
  studentId: string (required)
}
```

**Response (201):**
```javascript
{
  message: "Results published successfully",
  result: {
    _id: string,
    studentId: string,
    scores: object,
    totalScore: number,
    averageScore: number,
    certificatePath: string,
    publishedAt: string
  }
}
```

---

## Feedback Endpoints (`/api/feedback`)

### POST /api/feedback
**Purpose:** Submit student feedback

**Authentication:** Required (Student role)

**Request Body:**
```javascript
{
  targetDepartment: string (required),
  feedbackType: "suggestion" | "complaint" | "appreciation" (required),
  message: string (required)
}
```

**Response (201):**
```javascript
{
  message: "Feedback submitted successfully",
  feedback: {
    _id: string,
    studentId: string,
    targetDepartment: string,
    feedbackType: string,
    message: string,
    submittedAt: string
  }
}
```

---

### GET /api/feedback
**Purpose:** Get all student feedback (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
[
  {
    _id: string,
    studentId: {
      _id: string,
      userId: {
        _id: string,
        fullName: string,
        email: string
      },
      universityName: string
    },
    targetDepartment: string,
    feedbackType: string,
    message: string,
    submittedAt: string,
    createdAt: string
  }
]
```

---

## Messages Endpoints (`/api/messages`)

### GET /api/messages/thread/hr
**Purpose:** Get student's message thread with HR

**Authentication:** Required (Student role)

**Response (200):**
```javascript
[
  {
    _id: string,
    sender: string,
    receiver: string,
    senderRole: string,
    message: string,
    isRead: boolean,
    createdAt: string
  }
]
```

---

### GET /api/messages/threads
**Purpose:** Get all message threads (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
[
  {
    userId: string,
    fullName: string,
    email: string,
    role: string,
    profilePhoto: string,
    lastMessage: string,
    lastMessageTime: string,
    unreadCount: number
  }
]
```

---

### GET /api/messages/thread/:userId
**Purpose:** Get specific message thread

**Authentication:** Required (HR or Student role)

**Response (200):**
```javascript
{
  messages: [
    {
      _id: string,
      sender: string,
      receiver: string,
      senderRole: string,
      message: string,
      isRead: boolean,
      createdAt: string
    }
  ],
  otherUser: {
    _id: string,
    fullName: string,
    email: string,
    role: string,
    profilePhoto: string
  }
}
```

---

### POST /api/messages
**Purpose:** Send a new message

**Authentication:** Required (HR or Student role)

**Request Body:**
```javascript
{
  receiver: string (required),
  message: string (required)
}
```

**Response (201):**
```javascript
{
  message: "Message sent successfully",
  newMessage: {
    _id: string,
    sender: string,
    receiver: string,
    senderRole: string,
    message: string,
    isRead: false,
    createdAt: string
  }
}
```

---

### GET /api/messages/unread-count
**Purpose:** Get count of unread messages

**Authentication:** Required

**Response (200):**
```javascript
{
  count: number
}
```

---

## Notifications Endpoints (`/api/notifications`)

### GET /api/notifications
**Purpose:** Get recent notifications for user

**Authentication:** Required

**Response (200):**
```javascript
[
  {
    _id: string,
    userId: string,
    title: string,
    message: string,
    type: string,
    link: string,
    isRead: boolean,
    createdAt: string
  }
]
```

---

### GET /api/notifications/unread-count
**Purpose:** Get count of unread notifications

**Authentication:** Required

**Response (200):**
```javascript
{
  count: number
}
```

---

### PUT /api/notifications/:id/read
**Purpose:** Mark single notification as read

**Authentication:** Required

**Response (200):**
```javascript
{
  message: "Notification marked as read"
}
```

---

### PUT /api/notifications/mark-all-read
**Purpose:** Mark all notifications as read

**Authentication:** Required

**Response (200):**
```javascript
{
  message: "All notifications marked as read",
  modifiedCount: number
}
```

---

### DELETE /api/notifications/:id
**Purpose:** Delete a notification

**Authentication:** Required

**Response (200):**
```javascript
{
  message: "Notification deleted successfully"
}
```

---

## Journal Endpoints (`/api/journal`)

### POST /api/journal
**Purpose:** Create new journal entry

**Authentication:** Required (Student role)

**Request Body:**
```javascript
{
  title: string (required),
  content: string (required),
  department: string (required),
  mood: string (optional),
  date: string (ISO date, optional)
}
```

**Response (201):**
```javascript
{
  message: "Journal entry created successfully",
  entry: {
    _id: string,
    studentId: string,
    title: string,
    content: string,
    department: string,
    mood: string,
    date: string,
    createdAt: string
  }
}
```

---

### GET /api/journal/my-entries
**Purpose:** Get student's own journal entries

**Authentication:** Required (Student role)

**Response (200):**
```javascript
[
  {
    _id: string,
    studentId: string,
    title: string,
    content: string,
    department: string,
    mood: string,
    date: string,
    createdAt: string,
    updatedAt: string
  }
]
```

---

### GET /api/journal/student/:studentId
**Purpose:** Get journal entries for specific student (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
[
  {
    _id: string,
    studentId: string,
    title: string,
    content: string,
    department: string,
    mood: string,
    date: string,
    createdAt: string,
    updatedAt: string
  }
]
```

---

### DELETE /api/journal/:entryId
**Purpose:** Delete journal entry

**Authentication:** Required (Student role, own entries only)

**Response (200):**
```javascript
{
  message: "Journal entry deleted successfully"
}
```

---

## Statistics Endpoints (`/api/statistics`)

### GET /api/statistics/hr
**Purpose:** Get HR dashboard statistics

**Authentication:** Required (HR role)

**Response (200):**
```javascript
{
  totalApplications: number,
  pendingApplications: number,
  approvedApplications: number,
  rejectedApplications: number,
  activeStudents: number,
  totalFeedback: number,
  unreadMessages: number
}
```

---

### GET /api/statistics/supervisor
**Purpose:** Get supervisor dashboard statistics

**Authentication:** Required (Supervisor role)

**Response (200):**
```javascript
{
  totalStudents: number,
  studentsInDepartment: number,
  scoresSubmitted: number,
  pendingScores: number
}
```

---

### GET /api/statistics/student
**Purpose:** Get student dashboard statistics

**Authentication:** Required (Student role)

**Response (200):**
```javascript
{
  applicationStatus: string,
  currentDepartment: string,
  completedDepartments: number,
  totalDepartments: number,
  hasResults: boolean,
  journalEntries: number
}
```

---

## Users Endpoints (`/api/users`)

### GET /api/users/all
**Purpose:** Get all users (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
[
  {
    _id: string,
    fullName: string,
    email: string,
    role: string,
    isBanned: boolean,
    bannedAt: string,
    bannedBy: string,
    banReason: string,
    createdAt: string
  }
]
```

---

### POST /api/users/ban/:userId
**Purpose:** Ban a user (HR only)

**Authentication:** Required (HR role)

**Request Body:**
```javascript
{
  reason: string (required)
}
```

**Response (200):**
```javascript
{
  message: "User banned successfully"
}
```

---

### POST /api/users/unban/:userId
**Purpose:** Unban a user (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
{
  message: "User unbanned successfully"
}
```

---

### DELETE /api/users/:userId
**Purpose:** Delete a user (HR only)

**Authentication:** Required (HR role)

**Response (200):**
```javascript
{
  message: "User deleted successfully"
}
```

---

## Critical Rules for Phase 4

### 1. URL Paths Must Match Exactly
```
✅ CORRECT: /api/auth/login
❌ WRONG: /api/v2/auth/login
❌ WRONG: /api/authentication/login
```

### 2. Field Names Must Match Exactly
```javascript
// ✅ CORRECT
{ message: "login successful", token: "...", role: "student" }

// ❌ WRONG - field names changed
{ status: "success", authToken: "...", userRole: "student" }
```

### 3. Status Codes Must Match Exactly
```
✅ CORRECT: 200 for success, 201 for created, 400 for validation, 401 for auth, 403 for forbidden, 404 for not found, 500 for server error
❌ WRONG: Changing 200 to 201, or 401 to 403
```

### 4. Response Structure Must Match Exactly
```javascript
// ✅ CORRECT - flat structure matches original
{ message: "success", userId: "123", fullName: "John Doe" }

// ❌ WRONG - nested structure breaks frontend
{ message: "success", user: { id: "123", name: "John Doe" } }
```

### 5. MongoDB ObjectId Format
```javascript
// ✅ CORRECT - convert Supabase UUID to string that looks like ObjectId
userId: "507f1f77bcf86cd799439011" // 24 hex characters

// ❌ WRONG - exposing Supabase UUID format
userId: "550e8400-e29b-41d4-a716-446655440000" // UUID format
```

### 6. Date Format Must Match
```javascript
// ✅ CORRECT - ISO 8601 format
createdAt: "2026-07-22T08:43:06.334Z"

// ❌ WRONG - different format
createdAt: "2026-07-22 08:43:06"
```

### 7. Null vs Undefined vs Empty String
```javascript
// ✅ CORRECT - match original behavior
{ rejectionNote: null }  // if MongoDB had null
{ profilePhoto: "" }      // if MongoDB had empty string

// ❌ WRONG - changing null to empty string or vice versa
```

---

## Testing the API Contract

Before Phase 6 cutover, every endpoint must be tested:

1. **Request/Response Match**: Compare MongoDB route vs Supabase route responses
2. **Status Codes Match**: Verify error cases return same codes
3. **Field Names Match**: Check every JSON key is identical
4. **Data Types Match**: Ensure strings stay strings, numbers stay numbers
5. **Null Handling Match**: Verify null/undefined/empty string behavior
6. **Date Format Match**: Confirm ISO 8601 format
7. **Array Order Match**: Ensure sorting is identical (e.g., newest first)

---

**This document is the source of truth. If Phase 4 routes deviate from this contract, the frontend WILL break.**

**Last Updated:** 2026-07-22  
**Total Endpoints:** 50+  
**Status:** 🔒 LOCKED - DO NOT CHANGE
