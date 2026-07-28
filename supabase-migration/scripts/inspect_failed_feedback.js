// Inspect the failed student_feedback record
import fs from 'fs';
import { BSON } from 'bson';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const bsonPath = join(__dirname, '../../mongodb-backup-2026-07-22/rori-hotel/studentfeedbacks.bson');
const bsonData = fs.readFileSync(bsonPath);

const docs = [];
let offset = 0;

while (offset < bsonData.length) {
  try {
    const docSize = bsonData.readInt32LE(offset);
    const docBuffer = bsonData.slice(offset, offset + docSize);
    const doc = BSON.deserialize(docBuffer);
    docs.push(doc);
    offset += docSize;
  } catch (err) {
    break;
  }
}

console.log('='.repeat(80));
console.log('STUDENT FEEDBACK RECORDS - ALL DOCUMENTS');
console.log('='.repeat(80));
console.log(`\nTotal records: ${docs.length}\n`);

docs.forEach((doc, i) => {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`RECORD ${i + 1} - MongoDB ID: ${doc._id}`);
  console.log('='.repeat(80));
  console.log(JSON.stringify(doc, null, 2));
  console.log('\nField Analysis:');
  console.log(`  - _id: ${doc._id} (${typeof doc._id})`);
  console.log(`  - studentId: ${doc.studentId} (${typeof doc.studentId})`);
  console.log(`  - department: "${doc.department}" (${typeof doc.department}) ${doc.department === '' ? '❌ EMPTY STRING' : '✓'}`);
  console.log(`  - targetDepartment: "${doc.targetDepartment}" (${typeof doc.targetDepartment})`);
  console.log(`  - feedbackType: "${doc.feedbackType}" (${typeof doc.feedbackType})`);
  console.log(`  - type: "${doc.type}" (${typeof doc.type})`);
  console.log(`  - rating: ${doc.rating} (${typeof doc.rating})`);
  console.log(`  - comments: "${doc.comments}" (${typeof doc.comments})`);
  console.log(`  - message: "${doc.message}" (${typeof doc.message})`);
});

console.log('\n' + '='.repeat(80));
console.log('ANALYSIS COMPLETE');
console.log('='.repeat(80));
