// Verification script for Test 1.2 - Selam College Student Registration (Dual-Gate)
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function verifyTest12() {
  console.log('\n=== TEST 1.2 VERIFICATION: Selam College Student Registration (Dual-Gate) ===\n');
  
  // Test will use email: selamstudent@test.com
  const testEmail = 'selamstudent@test.com';
  
  // 1. Check user record
  const { data: users, error: userError } = await supabase
    .from('users')
    .select('id, email, full_name, role, college_name, created_at')
    .eq('email', testEmail)
    .order('created_at', { ascending: false });

  if (userError || !users || users.length === 0) {
    console.error('❌ User not found:', userError?.message || 'No records');
    console.log('\n⚠️  Please register a student with email:', testEmail);
    return;
  }

  const user = users[0];
  console.log('✅ User Record Found:');
  console.log('   - Email:', user.email);
  console.log('   - Name:', user.full_name);
  console.log('   - Role:', user.role);
  console.log('   - College Name:', user.college_name || 'NULL');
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
  console.log('   - College Name:', student.college_name);
  console.log('   - College Manager ID:', student.college_manager_id || 'NULL');
  console.log('   - Student ID:', student.student_id_number);
  console.log('   - Department Preference:', student.department_preference);
  console.log('   - Status:', student.status);

  // 3. Verify college manager link
  let collegeManager = null;
  if (student.college_manager_id) {
    const { data: manager } = await supabase
      .from('users')
      .select('id, email, full_name, role, college_name')
      .eq('id', student.college_manager_id)
      .single();
    
    collegeManager = manager;
    console.log('\n✅ Linked to College Manager:');
    console.log('   - Name:', manager.full_name);
    console.log('   - Email:', manager.email);
    console.log('   - College:', manager.college_name);
  } else {
    console.log('\n❌ NOT linked to any college manager');
  }

  // 4. Check HR notifications
  const { data: hrUsers } = await supabase
    .from('users')
    .select('id, email')
    .eq('role', 'hr');

  console.log('\n📬 HR Users in system:', hrUsers?.length || 0);
  
  const { data: hrNotifications } = await supabase
    .from('notifications')
    .select('*')
    .in('user_id', hrUsers.map(u => u.id))
    .eq('type', 'application')
    .gte('created_at', new Date(Date.now() - 120 * 60 * 1000).toISOString())
    .order('created_at', { ascending: false });

  console.log('📬 Recent HR Notifications (last 2 hours):', hrNotifications?.length || 0);
  if (hrNotifications && hrNotifications.length > 0) {
    const relevantNotif = hrNotifications.find(n => n.message.includes(user.full_name));
    if (relevantNotif) {
      console.log('   ✅ Found notification for this student');
      console.log('   - Message:', relevantNotif.message);
      console.log('   - Created:', relevantNotif.created_at);
    } else {
      console.log('   ⚠️  No notification found for this specific student');
    }
  }

  // 5. Check college manager notifications
  let cmNotifications = [];
  if (collegeManager) {
    const { data: notifs } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', collegeManager.id)
      .eq('type', 'application')
      .gte('created_at', new Date(Date.now() - 120 * 60 * 1000).toISOString())
      .order('created_at', { ascending: false });
    
    cmNotifications = notifs || [];
    console.log('\n📬 College Manager Notifications (last 2 hours):', cmNotifications.length);
    if (cmNotifications.length > 0) {
      const relevantNotif = cmNotifications.find(n => n.message.includes(user.full_name));
      if (relevantNotif) {
        console.log('   ✅ Found notification for this student');
        console.log('   - Message:', relevantNotif.message);
        console.log('   - Created:', relevantNotif.created_at);
      } else {
        console.log('   ⚠️  No notification found for this specific student');
      }
    }
  }

  // 6. Final verdict
  console.log('\n=== TEST 1.2 RESULTS ===');
  const checks = [
    { name: 'User created with role=student', pass: user.role === 'student' },
    { name: 'User college_name is "Selam College"', pass: user.college_name === 'Selam College' },
    { name: 'Student college_name is "Selam College"', pass: student.college_name === 'Selam College' },
    { name: 'Student linked to college manager', pass: !!student.college_manager_id },
    { name: 'College manager is for Selam College', pass: collegeManager && collegeManager.college_name === 'Selam College' },
    { name: 'Student status is pending', pass: student.status === 'pending' },
    { name: 'HR received notification', pass: hrNotifications && hrNotifications.some(n => n.message.includes(user.full_name)) },
    { name: 'College manager received notification', pass: cmNotifications && cmNotifications.some(n => n.message.includes(user.full_name)) }
  ];

  checks.forEach(check => {
    console.log(check.pass ? `✅ ${check.name}` : `❌ ${check.name}`);
  });

  const allPassed = checks.every(c => c.pass);
  console.log(allPassed ? '\n🎉 TEST 1.2 PASSED!' : '\n❌ TEST 1.2 FAILED - See issues above');
}

verifyTest12().catch(console.error);
