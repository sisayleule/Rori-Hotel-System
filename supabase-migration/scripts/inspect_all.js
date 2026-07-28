import fs from 'fs';
import { BSON } from 'bson';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function readBSON(collectionName) {
  const bsonPath = join(__dirname, `../../mongodb-backup-2026-07-22/rori-hotel/${collectionName}.bson`);
  if (!fs.existsSync(bsonPath)) return [];
  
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
  return docs;
}

const collections = ['supervisorscores', 'finalresults', 'studentfeedbacks', 'messages', 'notifications', 'journals'];

collections.forEach(coll => {
  const docs = readBSON(coll);
  console.log(`\n${'='.repeat(60)}`);
  console.log(`${coll.toUpperCase()} (${docs.length} documents)`);
  console.log('='.repeat(60));
  
  if (docs.length > 0) {
    console.log('\nSample document (first):');
    console.log(JSON.stringify(docs[0], null, 2));
    
    console.log('\nAll field names found:');
    const allKeys = new Set();
    docs.forEach(doc => Object.keys(doc).forEach(k => allKeys.add(k)));
    console.log(Array.from(allKeys).sort().join(', '));
  } else {
    console.log('(empty collection)');
  }
});
