import fs from 'fs';
import { BSON } from 'bson';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const collections = [
  'attendances',
  'finalresults',
  'journals',
  'messages',
  'notifications',
  'qrtokens',
  'studentfeedbacks',
  'students',
  'supervisorscores',
  'users'
];

console.log('📊 MongoDB Backup Collection Analysis');
console.log('═══════════════════════════════════════════════════════════\n');

const coreModels = ['users', 'students', 'finalresults', 'supervisorscores', 'studentfeedbacks', 'messages', 'notifications', 'journals'];

collections.forEach(collection => {
  const bsonPath = join(__dirname, `../../mongodb-backup-2026-07-22/rori-hotel/${collection}.bson`);
  
  if (!fs.existsSync(bsonPath)) {
    console.log(`❌ ${collection}: File not found`);
    return;
  }
  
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
  
  const isCore = coreModels.includes(collection);
  const status = isCore ? '✅ CORE' : '❌ NOT CORE';
  
  console.log(`${status} | ${collection.padEnd(20)} | ${docs.length.toString().padStart(4)} documents`);
  
  if (!isCore && docs.length > 0) {
    console.log(`         Sample record keys: ${Object.keys(docs[0]).slice(0, 5).join(', ')}`);
  }
});

console.log('\n═══════════════════════════════════════════════════════════');
console.log('\n📋 Summary:');
console.log('   Core models (7): users, students, finalresults, supervisorscores,');
console.log('                    studentfeedbacks, messages, notifications, journals');
console.log('\n   Non-core collections:');
console.log('   1. attendances');
console.log('   2. qrtokens');
