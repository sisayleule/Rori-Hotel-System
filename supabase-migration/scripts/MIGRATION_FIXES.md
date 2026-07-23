# Migration Script Fixes Required

## Issues Found:

###  1. **Students Table - Remove `current_supervisor` field**
**Line ~267 in 001_migrate_data.js:**

❌ **WRONG:**
```javascript
current_supervisor: mongoStudent.currentSupervisor || null,
```

✅ **CORRECT:** (Remove this line entirely - field doesn't exist in schema)

---

### 2. **Students Table - Remove extra fields not in schema**
**Line ~269-271:**

❌ **WRONG:**
```javascript
university: mongoStudent.university || null,
gpa: mongoStudent.gpa || null,
emergency_contact: mongoStudent.emergencyContact || null,
emergency_phone: mongoStudent.emergencyPhone || null,
```

✅ **CORRECT:** (Remove all these lines - fields don't exist in Phase 1 schema)

---

### 3. **Messages Table - Fix field names**
**Around line ~450-460:**

❌ **WRONG:**
```javascript
const messageData = {
  sender_id: senderId,
  receiver_id: receiverId,
  body: mongoMessage.body,  // ← WRONG FIELD NAME
  is_read: mongoMessage.isRead || false,
  created_at: mongoMessage.createdAt || new Date().toISOString(),
  updated_at: mongoMessage.updatedAt || new Date().toISOString()
};
```

✅ **CORRECT:**
```javascript
const messageData = {
  sender_id: senderId,
  receiver_id: receiverId,
  sender_role: mongoMessage.senderRole || 'student',  // ← ADD THIS (required NOT NULL)
  message: mongoMessage.body,  // ← CHANGE body → message
  is_read: mongoMessage.isRead || false,
  created_at: mongoMessage.createdAt || new Date().toISOString(),
  updated_at: mongoMessage.updatedAt || new Date().toISOString()
};
```

---

### 4. **Add "Skip if exists" logic to ALL tables**

Each table needs to check if records already exist before inserting.

**For Users (before createUser):**
```javascript
// Check if already exists
const { data: existingAuthUsers } = await supabase.auth.admin.listUsers();
const alreadyExists = existingAuthUsers.users.find(u => u.email === mongoUser.email);

if (alreadyExists) {
  userIdMap.set(mongoUser._id.toString(), alreadyExists.id);
  console.log(`   ⏭️  SKIPPED: ${mongoUser.email} (already exists)`);
  stats.users.migrated++;
  continue;
}
```

**For Students/Other tables (before insert):**
```javascript
// Check if already exists
const { data: existing } = await supabase
  .from('students')
  .select('id')
  .eq('user_id', userId)
  .single();

if (existing) {
  studentIdMap.set(mongoStudent._id.toString(), existing.id);
  console.log(`   ⏭️  SKIPPED: Student already exists`);
  stats.students.migrated++;
  continue;
}
```

**For Notifications (before insert):**
```javascript
// Check if already exists by user_id + created_at + title (unique combo)
const { data: existing } = await supabase
  .from('notifications')
  .select('id')
  .eq('user_id', userId)
  .eq('title', mongoNotif.title)
  .eq('created_at', mongoNotif.createdAt || new Date().toISOString())
  .single();

if (existing) {
  console.log(`   ⏭️  SKIPPED: Notification already exists`);
  stats.notifications.migrated++;
  continue;
}
```

---

## Summary of All Field Fixes:

| Table | Remove These Fields | Fix These Fields | Add These Fields |
|-------|---------------------|------------------|------------------|
| students | `current_supervisor`, `university`, `gpa`, `emergency_contact`, `emergency_phone` | - | - |
| messages | `body` | `body` → `message` | `sender_role` (required) |

---

## Action Required:

Due to file complexity, I recommend you manually apply these fixes to `001_migrate_data.js`:

1. Search for `current_supervisor` and remove that line
2. Search for `university:`, `gpa:`, `emergency_contact:`, `emergency_phone:` in students section and remove
3. Search for `body:` in messages section, change to `message:` and add `sender_role:`
4. Add skip-if-exists checks to each table's migration loop

Then re-run: `node 001_migrate_data.js`
