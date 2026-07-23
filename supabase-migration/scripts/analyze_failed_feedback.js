// Analyze the failed feedback record to find the best migration strategy
import fs from 'fs';
import { BSON } from 'bson';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Read student feedbacks
const feedbackPath = join(__dirname, '../../mongodb-backup-2026-07-22/rori-hotel/studentfeedbacks.bson');
const feedbackData = fs.readFileSync(feedbackPath);
let feedbacks = [];
let offset = 0;

while (offset < feedbackData.length) {
  try {
    const docSize = feedbackData.readInt32LE(offset);
    const docBuffer = feedbackData.slice(offset, offset + docSize);
    const doc = BSON.deserialize(docBuffer);
    feedbacks.push(doc);
    offset += docSize;
  } catch (err) {
    break;
  }
}

// Read students to find the current_department
const studentsPath = join(__dirname, '../../mongodb-backup-2026-07-22/rori-hotel/students.bson');
const studentsData = fs.readFileSync(studentsPath);
let students = [];
offset = 0;

while (offset < studentsData.length) {
  try {
    const docSize = studentsData.readInt32LE(offset);
    const docBuffer = studentsData.slice(offset, offset + docSize);
    const doc = BSON.deserialize(docBuffer);
    students.push(doc);
    offset += docSize;
  } catch (err) {
    break;
  }
}

console.log('='.repeat(80));
console.log('FAILED FEEDBACK ANALYSIS');
console.log('='.repeat(80));

const failedFeedback = feedbacks.find(f => f._id.toString() === '6a44151c2e6bb2b06596e798');

console.log('\nFailed Feedback Record:');
console.log(JSON.stringify(failedFeedback, null, 2));

console.log('\n' + '='.repeat(80));
console.log('Student Lookup (checking both userId and _id):');
console.log('='.repeat(80));
console.log(`Looking for studentId: ${failedFeedback.studentId.toString()}`);

// Try both userId and _id
const studentByUserId = students.find(s => s.userId && s.userId.toString() === failedFeedback.studentId.toString());
const studentById = students.find(s => s._id.toString() === failedFeedback.studentId.toString());

const student = studentByUserId || studentById;

if (studentByUserId) {
  console.log('✓ Found by userId match');
} else if (studentById) {
  console.log('✓ Found by _id match');
} else {
  console.log('✗ Not found by either userId or _id');
}

console.log('\n' + '='.repeat(80));
console.log('Associated Student:');
console.log('='.repeat(80));
console.log(student ? JSON.stringify(student, null, 2) : 'NOT FOUND');

console.log('\n' + '='.repeat(80));
console.log('MIGRATION STRATEGY ANALYSIS');
console.log('='.repeat(80));

console.log('\nProblem:');
console.log('  - targetDepartment field is empty string: ""');
console.log('  - Cannot insert into Supabase (violates department_name enum constraint)');
console.log('  - Valid enum values: Front Office, Housekeeping, Kitchen, F&B Service');

console.log('\nStudent Context:');
if (student) {
  console.log(`  - Current Department: ${student.currentDepartment || 'NULL'}`);
  console.log(`  - Completed Departments: ${JSON.stringify(student.completedDepartments || [])}`);
  console.log(`  - Department Rotation Order: ${JSON.stringify(student.departmentRotationOrder || [])}`);
  console.log(`  - Status: ${student.status}`);
} else {
  console.log('  - ❌ Student not found in backup (orphaned feedback)');
}

console.log('\nRecommended Solution:');
if (student && student.currentDepartment) {
  console.log(`  ✅ Use student's currentDepartment: "${student.currentDepartment}"`);
  console.log(`     Rationale: Student was likely submitting feedback about their current placement`);
} else if (student && student.completedDepartments && student.completedDepartments.length > 0) {
  const lastCompleted = student.completedDepartments[student.completedDepartments.length - 1];
  console.log(`  ✅ Use last completed department: "${lastCompleted}"`);
  console.log(`     Rationale: Feedback likely about most recent rotation`);
} else if (student && student.departmentRotationOrder && student.departmentRotationOrder.length > 0) {
  const firstDept = student.departmentRotationOrder[0];
  console.log(`  ✅ Use first department in rotation: "${firstDept}"`);
  console.log(`     Rationale: Best guess from planned rotation`);
} else {
  console.log(`  ⚠️  No department context available - genuinely unrecoverable`);
  console.log(`     Options: Skip this record OR add "Unspecified" to enum (requires schema change)`);
}

console.log('\n' + '='.repeat(80));
