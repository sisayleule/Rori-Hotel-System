// Verification script for Test 1.1 - Non-College Student Registration
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function verifyTest11() {
  console.log('\n=== TEST 1.1 VERIFICATION: Non-College Student Registration ===\n');
  
  // 1. Check user record by ID (from the logs)
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, email, full_name, role, college_name, created_at')
    .eq('id', '1572eabc-4e81-44cc-8e8d-e28a21626ac4')
    .single();

  if (userError || !user) {
    console.error('❌ User not found:', userError?.message || 'No record');
    return;
  }

  console.log('✅ User Record Found:');
  console.log('   - Email:', user.email);
  console.log('   - Name:', user.full_name);
  console.log('   - Role:', user.role);
  console.log('   - College Name:', user.college_name || 'NULL ✅');
  console.log('   - Created:', user.created_at);

  // 2. Check student record
  const { data: student, error: studentError } = await supabase
    .from('students')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (studentError) {
    console.error('❌ Student record not found:', studentError.message);
    return;
  }

  console.log('\n✅ Student Record Found:');
  console.log('   - University Name:', student.university_name);
  console.log('   - College Name:', student.college_name || 'NULL ✅');
  console.log('   - College Manager ID:', student.college_manager_id || 'NULL ✅');
  console.log('   - Student ID:', student.student_id_number);
  console.log('   - Department Preference:', student.department_preference);
  console.log('   - Status:', student.status);

  // 3. Check HR notifications
  const { data: hrUsers, error: hrError } = await supabase
    .from('users')
    .select('id, email')
    .eq('role', 'hr');

  console.log('\n📬 HR Users in system:', hrUsers?.length || 0);
  
  const { data: hrNotifications, error: notifError } = await supabase
    .from('notifications')
    .select('*')
    .in('user_id', hrUsers.map(u => u.id))
    .eq('type', 'application')  // Column is named 'type', not 'notification_type'
    .gte('created_at', new Date(Date.now() - 120 * 60 * 1000).toISOString()) // Last 2 hours
    .order('created_at', { ascending: false });

  console.log('📬 Recent HR Notifications (last 2 hours):', hrNotifications?.length || 0);
  if (hrNotifications && hrNotifications.length > 0) {
    console.log('   Latest notification message:', hrNotifications[0].message);
    console.log('   Created at:', hrNotifications[0].created_at);
  }

  // 4. Check college manager notifications (should be ZERO)
  const { data: cmUsers, error: cmError } = await supabase
    .from('users')
    .select('id, email')
    .eq('role', 'college_manager');

  const { data: cmNotifications, error: cmNotifError } = await supabase
    .from('notifications')
    .select('*')
    .in('user_id', cmUsers.map(u => u.id))
    .eq('type', 'application')  // Column is named 'type', not 'notification_type'
    .gte('created_at', new Date(Date.now() - 120 * 60 * 1000).toISOString())  // Last 2 hours
    .order('created_at', { ascending: false });

  console.log('📬 Recent College Manager Notifications (last 2 hours):', cmNotifications?.length || 0);
  
  // 5. Final verdict
  console.log('\n=== TEST 1.1 RESULTS ===');
  const checks = [
    { name: 'User created with role=student', pass: user.role === 'student' },
    { name: 'User college_name is NULL', pass: !user.college_name },
    { name: 'Student college_name is NULL', pass: !student.college_name },
    { name: 'Student college_manager_id is NULL', pass: !student.college_manager_id },
    { name: 'Student status is pending', pass: student.status === 'pending' },
    { name: 'HR received notification', pass: hrNotifications && hrNotifications.length > 0 },
    { name: 'College manager did NOT receive notification', pass: !cmNotifications || cmNotifications.length === 0 }
  ];

  checks.forEach(check => {
    console.log(check.pass ? `✅ ${check.name}` : `❌ ${check.name}`);
  });

  const allPassed = checks.every(c => c.pass);
  console.log(allPassed ? '\n🎉 TEST 1.1 PASSED!' : '\n❌ TEST 1.1 FAILED - See issues above');
}

verifyTest11().catch(console.error);
