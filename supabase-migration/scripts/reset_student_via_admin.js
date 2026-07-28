// Reset student password using admin API
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../.env') });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function resetPassword() {
  console.log('Finding student user...\n');
  
  const { data: publicUser } = await supabaseAdmin
    .from('users')
    .select('id, email')
    .eq('email', 'browser.test.student@gmail.com')
    .single();
  
  console.log(`Student UUID: ${publicUser.id}`);
  console.log(`Email: ${publicUser.email}\n`);
  
  console.log('Resetting password via admin API...');
  
  const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
    publicUser.id,
    { password: 'TestStudent2026!' }
  );
  
  if (error) {
    console.error('Error:', error.message);
    return;
  }
  
  console.log('\n✅ Password reset successful!');
  console.log('\nNew credentials:');
  console.log('  Email: browser.test.student@gmail.com');
  console.log('  Password: TestStudent2026!');
}

resetPassword();
