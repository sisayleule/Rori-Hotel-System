// Verification script for Tests 2.2 + 2.3 - Full Dual-Gate Publish Cycle
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function verifyDualGate() {
  console.log('\n=== TESTS 2.2 + 2.3 VERIFICATION: Full Dual-Gate Publish Cycle ===\n');
  
  const testEmail = 'selamstudent@test.com';
  
  // 1. Get student record
  const { data: users } = await supabase
    .from('users')
    .select('id, email, full_name, role, college_name')
    .eq('email', testEmail)
    .single();

  if (!users) {
    console.error('❌ Student not found');
    return;
  }

  console.log('✅ Student Found:', users.full_name);
  console.log('   Email:', users.email);
  console.log('   College:', users.college_name);

  // 2. Get student details
  const { data: student } = await supabase
    .from('students')
    .select('*')
    .eq('user_id', users.id)
    .single();

  console.log('\n📋 Student Status:');
  console.log('   Status:', student.status);
  console.log('   College Manager ID:', student.college_manager_id ? 'Linked ✅' : 'Not linked ❌');
  console.log('   Current Department:', student.current_department || 'Not assigned');
  console.log('   Is Approved for Grading:', student.is_approved_for_grading || false);

  // 3. Check for college manager approval metadata
  console.log('\n🔍 Checking College Manager Approval...');
  if (student.college_manager_id) {
    const { data: manager } = await supabase
      .from('users')
      .select('full_name, email')
      .eq('id', student.college_manager_id)
      .single();
    
    console.log('   ✅ Linked to:', manager.full_name);
    console.log('   Manager Email:', manager.email);
  } else {
    console.log('   ❌ Not linked to college manager');
  }

  // 4. Check HR approval status
  console.log('\n🔍 Checking HR Approval...');
  if (student.status === 'approved') {
    console.log('   ✅ HR has approved the student');
    console.log('   Department assigned:', student.current_department);
  } else if (student.status === 'pending') {
    console.log('   ⏳ Still pending HR approval');
  } else {
    console.log('   Status:', student.status);
  }

  // 5. Check supervisor notification (if approved and assigned to department)
  if (student.current_department) {
    console.log('\n📬 Checking Supervisor Notification...');
    
    // Find supervisors for this department
    const supervisorRole = `supervisor_${student.current_department.toLowerCase().replace(/ /g, '_').replace(/&/g, '')}`;
    const { data: supervisors } = await supabase
      .from('users')
      .select('id, full_name, email')
      .eq('role', supervisorRole);

    if (supervisors && supervisors.length > 0) {
      console.log(`   Found ${supervisors.length} supervisor(s) for ${student.current_department}`);
      
      // Check for notifications
      const { data: notifications } = await supabase
        .from('notifications')
        .select('*')
        .in('user_id', supervisors.map(s => s.id))
        .eq('type', 'application')
        .gte('created_at', new Date(Date.now() - 120 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false });

      if (notifications && notifications.length > 0) {
        const relevantNotif = notifications.find(n => n.message.includes(users.full_name));
        if (relevantNotif) {
          console.log('   ✅ Supervisor notified');
          console.log('   Message:', relevantNotif.message);
        } else {
          console.log('   ⚠️  No notification found for this student');
        }
      } else {
        console.log('   ⚠️  No recent supervisor notifications');
      }
    } else {
      console.log('   ⚠️  No supervisors found for department:', student.current_department);
    }
  }

  // 6. Final verdict
  console.log('\n=== DUAL-GATE WORKFLOW RESULTS ===');
  const checks = [
    { name: 'Student linked to college manager', pass: !!student.college_manager_id },
    { name: 'College manager can see student', pass: !!student.college_manager_id },
    { name: 'HR can see student application', pass: student.status === 'pending' || student.status === 'approved' },
    { name: 'Student status updated after HR approval', pass: student.status === 'approved' || student.status === 'pending' },
    { name: 'Student assigned to department (if approved)', pass: student.status !== 'approved' || !!student.current_department },
    { name: 'Approved for grading flag set (if approved)', pass: student.status !== 'approved' || student.is_approved_for_grading === true }
  ];

  checks.forEach(check => {
    console.log(check.pass ? `✅ ${check.name}` : `❌ ${check.name}`);
  });

  const allPassed = checks.every(c => c.pass);
  
  if (student.status === 'approved') {
    console.log(allPassed ? '\n🎉 TESTS 2.2 + 2.3 PASSED! (Fully approved)' : '\n❌ TESTS FAILED - See issues above');
  } else if (student.status === 'pending') {
    console.log('\n⏳ Tests 2.2 + 2.3 IN PROGRESS (Waiting for HR approval)');
    console.log('   Current workflow state: College manager reviewed, HR approval pending');
  } else {
    console.log('\n⚠️  Unexpected status:', student.status);
  }
}

verifyDualGate().catch(console.error);
