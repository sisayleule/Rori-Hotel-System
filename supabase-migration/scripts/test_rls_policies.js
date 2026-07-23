// ============================================================================
// RLS POLICY TEST - Verify student can access their own data
// ============================================================================
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../.env') });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

console.log('\n╔════════════════════════════════════════════════════════════════════╗');
console.log('║           RLS POLICY VERIFICATION TEST                             ║');
console.log('╚════════════════════════════════════════════════════════════════════╝\n');

async function testHRLogin() {
  console.log('🔐 TEST 1: HR Login Authentication');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  const { data, error } = await supabase.auth.signInWithPassword({
    email: 'hr@rorihotel.com',
    password: 'hr123456'
  });
  
  if (error) {
    console.error('   ✗ HR Login FAILED:', error.message);
    return null;
  }
  
  console.log('   ✅ HR Login SUCCESSFUL');
  console.log(`   User ID: ${data.user.id}`);
  console.log(`   Email: ${data.user.email}`);
  console.log(`   Role: ${data.user.user_metadata.role}`);
  console.log(`   Session Token: ${data.session.access_token.substring(0, 40)}...`);
  console.log('');
  
  await supabase.auth.signOut();
  return data.user.id;
}

async function testStudentLoginAndRLS() {
  console.log('🎓 TEST 2: Student Login + RLS Policy Verification');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  
  // Test with browser.test.student@gmail.com (password reset via RESET_TEST_PASSWORD.sql)
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: 'browser.test.student@gmail.com',
    password: 'TestStudent2026!'
  });
  
  if (authError) {
    console.error('   ✗ Student Login FAILED:', authError.message);
    return;
  }
  
  console.log('   ✅ STEP 1: Student Login SUCCESSFUL');
  console.log(`   User ID: ${authData.user.id}`);
  console.log(`   Email: ${authData.user.email}`);
  console.log(`   Role: ${authData.user.user_metadata.role}`);
  console.log('');
  
  // TEST: Can student read their own user record?
  console.log('   🔍 STEP 2: Testing users table RLS (read own record)...');
  const { data: userData, error: userError } = await supabase
    .from('users')
    .select('*')
    .eq('id', authData.user.id)
    .single();
  
  if (userError) {
    console.error(`   ✗ FAILED: Cannot read own user record - ${userError.message}`);
  } else {
    console.log(`   ✅ SUCCESS: Can read own user record`);
    console.log(`      Full name: ${userData.full_name}`);
    console.log(`      Role: ${userData.role}`);
  }
  console.log('');
  
  // TEST: Can student read their own student profile?
  console.log('   🔍 STEP 3: Testing students table RLS (read own profile)...');
  const { data: studentData, error: studentError } = await supabase
    .from('students')
    .select('*')
    .eq('user_id', authData.user.id)
    .single();
  
  if (studentError) {
    console.error(`   ✗ FAILED: Cannot read own student profile - ${studentError.message}`);
  } else {
    console.log(`   ✅ SUCCESS: Can read own student profile`);
    console.log(`      Student ID: ${studentData.id}`);
    console.log(`      Status: ${studentData.status}`);
    console.log(`      Current Department: ${studentData.current_department || 'None'}`);
    console.log(`      Start Date: ${studentData.start_date || 'Not set'}`);
  }
  console.log('');
  
  // TEST: Can student read their own journal entries?
  console.log('   🔍 STEP 4: Testing journal_entries table RLS (read own journals)...');
  const { data: journalData, error: journalError } = await supabase
    .from('journal_entries')
    .select('*')
    .eq('student_id', studentData?.id);
  
  if (journalError) {
    console.error(`   ✗ FAILED: Cannot read own journal entries - ${journalError.message}`);
  } else {
    console.log(`   ✅ SUCCESS: Can read own journal entries`);
    console.log(`      Found ${journalData.length} journal entry(ies)`);
    if (journalData.length > 0) {
      journalData.forEach((entry, i) => {
        console.log(`      [${i+1}] "${entry.title}" - ${entry.entry_date} (${entry.department})`);
      });
    }
  }
  console.log('');
  
  // TEST: Can student read their own messages?
  console.log('   🔍 STEP 5: Testing messages table RLS (read own messages)...');
  const { data: messagesData, error: messagesError } = await supabase
    .from('messages')
    .select('*')
    .or(`sender_id.eq.${authData.user.id},receiver_id.eq.${authData.user.id}`);
  
  if (messagesError) {
    console.error(`   ✗ FAILED: Cannot read own messages - ${messagesError.message}`);
  } else {
    console.log(`   ✅ SUCCESS: Can read own messages`);
    console.log(`      Found ${messagesData.length} message(s)`);
    if (messagesData.length > 0) {
      messagesData.slice(0, 2).forEach((msg, i) => {
        console.log(`      [${i+1}] "${msg.message.substring(0, 30)}..." ${msg.is_read ? '(read)' : '(unread)'}`);
      });
    }
  }
  console.log('');
  
  // TEST: Can student read ANOTHER student's profile? (should fail)
  console.log('   🔍 STEP 6: Testing students table RLS (DENY read other student)...');
  const { data: otherStudentData, error: otherStudentError } = await supabase
    .from('students')
    .select('*')
    .neq('user_id', authData.user.id)
    .limit(1);
  
  if (otherStudentError) {
    console.log(`   ⚠️  Query error: ${otherStudentError.message}`);
  } else if (!otherStudentData || otherStudentData.length === 0) {
    console.log(`   ✅ CORRECT: RLS denied access to other students' profiles`);
  } else {
    console.log(`   ✗ SECURITY ISSUE: Student can read ${otherStudentData.length} other student(s)!`);
  }
  console.log('');
  
  await supabase.auth.signOut();
}

async function main() {
  await testHRLogin();
  await testStudentLoginAndRLS();
  
  console.log('╔════════════════════════════════════════════════════════════════════╗');
  console.log('║                    VERIFICATION COMPLETE                           ║');
  console.log('╚════════════════════════════════════════════════════════════════════╝\n');
}

main();
