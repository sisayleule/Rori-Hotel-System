import fs from 'fs';
import { BSON } from 'bson';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const bsonPath = join(__dirname, '../../mongodb-backup-2026-07-22/rori-hotel/students.bson');
const bsonData = fs.readFileSync(bsonPath);

const students = [];
let offset = 0;

while (offset < bsonData.length) {
  try {
    const docSize = bsonData.readInt32LE(offset);
    const docBuffer = bsonData.slice(offset, offset + docSize);
    const doc = BSON.deserialize(docBuffer);
    students.push(doc);
    offset += docSize;
  } catch (err) {
    break;
  }
}

console.log(`Found ${students.length} students\n`);

students.forEach((student, i) => {
  console.log(`Student ${i + 1}:`);
  console.log(JSON.stringify(student, null, 2));
  console.log('\n---\n');
});
