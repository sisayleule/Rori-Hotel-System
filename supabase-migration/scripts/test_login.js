import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../.env') });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

console.log('🔐 TESTING MIGRATED USER LOGIN\n');

// Test HR account
console.log('Testing HR account: hr@rorihotel.com / hr123456');
const { data: hrData, error: hrError } = await supabase.auth.signInWithPassword({
  email: 'hr@rorihotel.com',
  password: 'hr123456'
});

if (hrError) {
  console.log('❌ HR LOGIN FAILED:', hrError.message);
} else {
  console.log('✅ HR LOGIN SUCCESSFUL!');
  console.log(`   User ID: ${hrData.user.id}`);
  console.log(`   Email: ${hrData.user.email}`);
  console.log(`   Role: ${hrData.user.user_metadata.role}`);
  console.log(`   Token: ${hrData.session.access_token.substring(0, 40)}...`);
}

console.log('\n');

// Test Supervisor account
console.log('Testing Supervisor account: hk@rorihotel.com / sup123456');
const { data: supData, error: supError } = await supabase.auth.signInWithPassword({
  email: 'hk@rorihotel.com',
  password: 'sup123456'
});

if (supError) {
  console.log('❌ SUPERVISOR LOGIN FAILED:', supError.message);
} else {
  console.log('✅ SUPERVISOR LOGIN SUCCESSFUL!');
  console.log(`   User ID: ${supData.user.id}`);
  console.log(`   Email: ${supData.user.email}`);
  console.log(`   Role: ${supData.user.user_metadata.role}`);
  console.log(`   Token: ${supData.session.access_token.substring(0, 40)}...`);
}
