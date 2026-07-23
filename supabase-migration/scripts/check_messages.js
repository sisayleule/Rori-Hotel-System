import fs from 'fs';
import { BSON } from 'bson';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const bsonPath = join(__dirname, '../../mongodb-backup-2026-07-22/rori-hotel/messages.bson');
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

console.log('='.repeat(70));
console.log('MONGODB MESSAGES - SAMPLE DOCUMENTS');
console.log('='.repeat(70));
console.log(`\nTotal messages: ${docs.length}\n`);

docs.slice(0, 2).forEach((doc, i) => {
  console.log(`Message ${i + 1}:`);
  console.log(JSON.stringify(doc, null, 2));
  console.log('\n' + '='.repeat(70) + '\n');
});
