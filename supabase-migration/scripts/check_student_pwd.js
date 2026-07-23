import fs from 'fs';
import { BSON } from 'bson';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const usersPath = join(__dirname, '../../mongodb-backup-2026-07-22/rori-hotel/users.bson');
const bsonData = fs.readFileSync(usersPath);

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

const student = docs.find(u => u.email === 'sisoya14@gmail.com');
console.log('Student user document:');
console.log(JSON.stringify(student, null, 2));
