# Schema Deviation Analysis: student_feedback.target_department

## 🔍 Summary

**You are correct to question this.** There IS a schema deviation between the original MongoDB model and the Phase 1 Supabase schema.

---

## 📋 Original MongoDB Schema

**File:** `rori-hotel/server/models/StudentFeedback.js`

```javascript
{
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  targetDepartment: {
    type: String,        // ← PLAIN STRING
    // NO required: true  // ← OPTIONAL (nullable)
    // NO enum constraint // ← ANY STRING ALLOWED
  },
  feedbackType: {
    type: String,
    required: true,
    enum: ['complaint', 'recommendation']
  },
  message: {
    type: String,
    required: true
  }
}
```

**Original Constraints:**
- ✅ `targetDepartment`: Plain `String` type
- ✅ `targetDepartment`: **OPTIONAL** (no `required: true`)
- ✅ `targetDepartment`: **NO enum constraint**
- ❌ **Validation bug:** MongoDB accepted empty strings `""`

---

## 📋 Phase 1 Supabase Schema

**File:** `supabase-migration/sql/005_feedback_messages_notifications_journal.sql`

```sql
CREATE TABLE IF NOT EXISTS student_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  
  target_department department_name NOT NULL,  -- ← ENUM TYPE + NOT NULL
  feedback_type feedback_type NOT NULL,
  message TEXT NOT NULL,
  
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

**Phase 1 Constraints:**
- ⚠️ `target_department`: **`department_name` enum** (not plain text)
- ⚠️ `target_department`: **`NOT NULL`** (not optional)
- ⚠️ `target_department`: **Restricted to 4 values**: `'Front Office'`, `'Housekeeping'`, `'Kitchen'`, `'F&B Service'`

---

## 🚨 Schema Deviation Details

### Deviation 1: Type Change (String → Enum)
**Original:** Plain `String` (any value allowed)  
**Phase 1:** `department_name` enum (4 values only)

**When Changed:** During Phase 1 schema design  
**Why Changed:** Not documented in Phase 1 comments

**Impact:**
- ❌ Cannot store feedback about non-standard departments
- ❌ Cannot store feedback with misspelled department names
- ❌ Rejects empty strings (original bug exposed)

### Deviation 2: Nullability Change (Optional → Required)
**Original:** Optional field (nullable)  
**Phase 1:** `NOT NULL` constraint (required)

**When Changed:** During Phase 1 schema design  
**Why Changed:** Not documented in Phase 1 comments

**Impact:**
- ❌ Cannot migrate records with missing department
- ❌ Cannot migrate records with empty string department
- ❌ Cannot insert `NULL` to represent "unknown department"

---

## 🤔 Why Was This Changed?

**Possible Rationale (not explicitly documented):**
1. **Data integrity:** Force all feedback to have a valid department
2. **Query optimization:** Enum is more efficient than free-text
3. **Consistency:** Match other department fields (students.current_department, supervisor_scores.department)
4. **Fix validation bug:** Prevent empty strings from original app

**However:**
- ⚠️ This makes the schema **MORE restrictive** than the original
- ⚠️ Creates migration difficulties for existing "bad" data
- ⚠️ No documentation explaining the deviation

---

## 🔧 Current Error Explained

**Error:** `invalid input value for enum department_name: ""`

**Root Cause Chain:**
1. Original MongoDB model allowed `targetDepartment` to be empty string
2. Original app had validation bug (didn't enforce department selection)
3. Record was created with `targetDepartment: ""`
4. Phase 1 schema enforced stricter constraints (enum + NOT NULL)
5. Migration script tries to insert empty string
6. PostgreSQL enum rejects empty string (not in enum values)

**This is NOT just an enum rejection - it's a combination of:**
- Enum type (empty string not in `['Front Office', 'Housekeeping', 'Kitchen', 'F&B Service']`)
- NOT NULL constraint (can't insert `NULL` either)

---

## ✅ Correct Fix Options

### Option A: Insert NULL (HONEST - but requires schema change)

**Requires:**
1. Alter Phase 1 schema: `ALTER TABLE student_feedback ALTER COLUMN target_department DROP NOT NULL;`
2. Update migration script to insert `NULL` when department is empty/missing
3. Update RLS policies to handle NULL department
4. Update API to handle NULL department

**Pros:**
- ✅ Most honest representation ("department unknown")
- ✅ Preserves original data intent (optional field)
- ✅ Matches original MongoDB schema

**Cons:**
- ⚠️ Requires schema change (alters Phase 1 design)
- ⚠️ Requires policy updates
- ⚠️ Backend API must handle NULL case

### Option B: Smart Fallback (PRAGMATIC - current recommendation)

**Implementation:**
1. Keep Phase 1 schema as-is (stricter constraints)
2. Use student's `currentDepartment` when `targetDepartment` is empty
3. Log the fallback for audit trail
4. Accept deviation as "data cleaning" during migration

**Pros:**
- ✅ No schema changes required
- ✅ Provides valid department value
- ✅ Contextually reasonable (student was in that department)
- ✅ Backend API unchanged

**Cons:**
- ⚠️ Infers data that wasn't explicitly provided
- ⚠️ Slight misrepresentation (feedback may not be about that department)
- ⚠️ Perpetuates stricter-than-original constraints

### Option C: Skip Record (SAFE - current behavior)

**Implementation:**
- Keep current behavior: skip records with empty department
- Accept 50% success rate (1/2 feedback migrated)
- Document as known limitation

**Pros:**
- ✅ No schema changes
- ✅ No data inference
- ✅ No risk of misattribution

**Cons:**
- ❌ Loses user-generated content
- ❌ Incomplete migration
- ❌ Creates perception of failure

---

## 📊 Live Schema Verification Required

**Before deciding, run this query in Supabase SQL Editor:**

```sql
SELECT 
  column_name,
  data_type,
  udt_name,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'student_feedback'
ORDER BY ordinal_position;
```

**Expected Result:**
```
| column_name        | data_type | udt_name        | is_nullable |
|--------------------|-----------|-----------------|-------------|
| target_department  | USER-DEFINED | department_name | NO          |
```

This confirms:
- `data_type: USER-DEFINED` → It's an enum (not text)
- `udt_name: department_name` → Specifically the department_name enum
- `is_nullable: NO` → NOT NULL constraint is active

---

## 🎯 Recommendation

**After live schema verification:**

1. **If `is_nullable = NO`:** You must choose Option A (schema change) or Option B (smart fallback)
   - **Cannot insert NULL** without altering schema
   - **Cannot insert empty string** (enum constraint)
   - **Cannot skip without losing data**

2. **If `is_nullable = YES`:** Option A becomes viable without schema change
   - Simply insert `NULL` when department is empty
   - Most honest representation

**My recommendation:** Run the verification query first, then decide based on:
- Your tolerance for schema deviations from original MongoDB
- Your preference for data integrity vs. data preservation
- Your willingness to handle NULL departments in backend API

---

**Key Question:** Why did Phase 1 make `target_department` NOT NULL when the original was optional? Was this intentional hardening, or an oversight?
