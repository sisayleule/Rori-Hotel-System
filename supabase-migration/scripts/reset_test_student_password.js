// Reset password for browser.test.student@gmail.com so we can test RLS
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
  console.log('Resetting password for browser.test.student@gmail.com...\n');
  
  // Get user ID from public.users table
  const { data: publicUser, error: publicError } = await supabaseAdmin
    .from('users')
    .select('id, email')
    .eq('email', 'browser.test.student@gmail.com')
    .single();
  
  if (publicError) {
    console.error('Error finding user:', publicError.message);
    return;
  }
  
  console.log(`Found student: ${publicUser.email} (${publicUser.id})`);
  
  // Generate bcrypt hash for new password
  const bcrypt = (await import('bcrypt')).default;
  const newPasswordHash = await bcrypt.hash('TestStudent2026!', 10);
  
  console.log(`Generated new password hash: ${newPasswordHash.substring(0, 30)}...`);
  
  // Update password using our SQL function
  const { data, error } = await supabaseAdmin.rpc('update_auth_password', {
    user_id: publicUser.id,
    bcrypt_hash: newPasswordHash
  });
  
  if (error) {
    console.error('Error updating password:', error.message);
    return;
  }
  
  console.log('✅ Password reset successful!');
  console.log('\nNew credentials:');
  console.log('   Email: browser.test.student@gmail.com');
  console.log('   Password: TestStudent2026!');
}

resetPassword();
