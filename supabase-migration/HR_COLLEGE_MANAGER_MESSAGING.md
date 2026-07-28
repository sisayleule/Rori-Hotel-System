# HR ↔ College Manager Messaging Feature

**Date:** July 25, 2026  
**Status:** ✅ Complete - Ready for Testing

---

## Overview

Extended the existing HR ↔ Student messaging system to support HR ↔ College Manager communication. This is an **additive feature** - no existing functionality was changed, only new role permissions and one new page were added.

---

## Backend Changes

### File: `supabase-migration/routes/messages.js`

#### 1. Extended Authorization for Existing Routes

**GET /api/messages/thread/hr** (Line ~24)
- **Before:** `requireRole('student')`
- **After:** `requireRole('student', 'college_manager')`
- **Effect:** College managers can now fetch their thread with HR using the same endpoint students use

**GET /api/messages/thread/:userId** (Line ~141)
- **Added:** College manager authorization check
- **Logic:** College managers can only message HR (same restriction as students)

**POST /api/messages** (Line ~205)
- **Before:** `requireRole('hr', 'student')`
- **After:** `requireRole('hr', 'student', 'college_manager')`
- **Added:** Authorization check preventing college managers from messaging anyone except HR
- **Added:** Notification link routing for college managers (`/college-manager/messages`)

#### 2. New Endpoint Added

**GET /api/messages/college-manager-threads** (HR only)
- **Purpose:** Returns list of all college managers with last message and unread count
- **Response Format:**
```json
[
  {
    "otherUserId": "uuid",
    "fullName": "Manager Name",
    "email": "manager@college.edu",
    "role": "college_manager",
    "lastMessage": { message object or null },
    "unreadCount": 0
  }
]
```

---

## Frontend Changes

### New Files Created

#### 1. `rori-hotel/client/src/pages/collegeManager/CollegeManagerMessages.jsx`
- **Pattern:** Copied from `StudentMessages.jsx`
- **Functionality:**
  - Fetches messages from `/messages/thread/hr`
  - Displays chat UI with HR avatar and branding
  - Sends messages to HR via `POST /messages`
  - Auto-scrolls to new messages
  - Polls for updates every 15 seconds
  - Real-time message bubbles (HR on left, college manager on right)

### Modified Files

#### 2. `rori-hotel/client/src/components/Sidebar.jsx`
- **Added:** "Messages" link to college manager navigation
- **Route:** `/college-manager/messages`

#### 3. `rori-hotel/client/src/App.jsx`
- **Imported:** `CollegeManagerMessages` component
- **Added:** Route `/college-manager/messages` with `college_manager` role protection

#### 4. `rori-hotel/client/src/pages/hr/HRMessages.jsx`
- **Changed:** Display logic to show role badges for college managers
- **Added:** "College Manager" label in thread list for non-student contacts
- **Added:** Dynamic header showing "College Manager" or "Student Intern" based on thread.role
- **Note:** No API changes needed - existing `/messages/threads` endpoint now includes college managers automatically

---

## Authorization Rules

### College Manager Restrictions
✅ College managers CAN:
- Message HR only
- View their conversation history with HR
- Receive notifications when HR sends messages

❌ College managers CANNOT:
- Message other college managers
- Message students
- Message supervisors
- See conversations between HR and other users

### HR Permissions
✅ HR CAN:
- Message students
- Message college managers
- View all conversations in one unified list
- See role badges distinguishing students from college managers

❌ HR CANNOT:
- Message supervisors (not in scope for this feature)

---

## Testing Checklist

### Test 1: College Manager → HR
1. Login as college manager (Hawassa or Selam)
2. Navigate to Messages in sidebar
3. Type a message to HR
4. Click Send
5. **Expected:**
   - Message appears on right side (gold bubble)
   - Timestamp shows
   - Message saved to database

### Test 2: HR → College Manager
1. Login as HR
2. Navigate to Messages
3. Find college manager in conversation list (should show "College Manager" badge)
4. Click on college manager thread
5. Header should show "College Manager" subtitle
6. Type and send message
7. **Expected:**
   - Message appears on left side (white bubble)
   - College manager receives notification
   - Unread count updates

### Test 3: Cross-Conversation Privacy
1. Login as Hawassa college manager
2. Try to access Selam manager's conversation
3. **Expected:** Cannot see other manager's messages
4. **Verification:** Check browser Network tab - API should only return messages for logged-in manager

### Test 4: Role Badge Display
1. Login as HR
2. View Messages page
3. **Expected:**
   - Students show default styling
   - College managers show "COLLEGE MANAGER" badge in gold
   - Thread header updates based on selected conversation role

### Test 5: Notification Routing
1. College manager sends message to HR
2. HR should receive notification
3. Click notification
4. **Expected:** Routes to `/hr/messages` and opens correct thread

---

## Database Schema

**No changes required** - uses existing `messages` table:
- `sender_id` (UUID)
- `receiver_id` (UUID)
- `sender_role` (TEXT)
- `message` (TEXT)
- `is_read` (BOOLEAN)
- `created_at` (TIMESTAMP)

---

## API Endpoints Summary

| Method | Endpoint | Roles | Purpose |
|--------|----------|-------|---------|
| GET | `/messages/thread/hr` | student, college_manager | Get my thread with HR |
| GET | `/messages/threads` | hr | Get all conversation threads (students + managers) |
| GET | `/messages/college-manager-threads` | hr | Get only college manager threads |
| GET | `/messages/thread/:userId` | hr, student, college_manager | Get specific thread |
| POST | `/messages` | hr, student, college_manager | Send message |
| GET | `/messages/unread-count` | all | Get unread message count |

---

## Files Modified

### Backend (1 file)
- `supabase-migration/routes/messages.js` - Extended authorization, added college manager support

### Frontend (4 files)
- `rori-hotel/client/src/pages/collegeManager/CollegeManagerMessages.jsx` - NEW
- `rori-hotel/client/src/components/Sidebar.jsx` - Added Messages link
- `rori-hotel/client/src/App.jsx` - Added route
- `rori-hotel/client/src/pages/hr/HRMessages.jsx` - Added role badges

---

## Success Criteria

✅ College managers can message HR  
✅ HR can message college managers  
✅ College managers see only their own conversation  
✅ HR sees both students and college managers in unified list  
✅ Role badges distinguish message sources  
✅ Authorization prevents cross-college-manager messaging  
✅ Notifications route correctly  
✅ Existing student messaging unchanged

---

## Next Steps

1. Test all 5 test scenarios above
2. Verify unread badge counts update correctly
3. Confirm real-time polling works (wait 15 seconds after sending)
4. Check mobile responsive layout
5. Verify email notifications sent correctly
