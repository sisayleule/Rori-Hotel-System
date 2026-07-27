// Test 6.1: RLS Cross-Student Access Test
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY // Using service role to setup, then we'll test with student tokens
);

async function testRLSCrossStudentAccess() {
  console.log('\n=== TEST 6.1: RLS Cross-Student Access Test ===\n');
  
  // Get two different students
  const { data: students, error: studentsError } = await supabase
    .from('students')
    .select('id, user_id, university_name')
    .limit(2);

  if (studentsError) {
    console.error('❌ Error fetching students:', studentsError.message);
    return;
  }

  if (!students || students.length < 2) {
    console.error('❌ Need at least 2 students in the system. Found:', students?.length || 0);
    return;
  }

  // Get user info for these students
  const { data: users } = await supabase
    .from('users')
    .select('id, email, full_name')
    .in('id', students.map(s => s.user_id));

  const studentA = {
    ...students[0],
    users: users?.find(u => u.id === students[0].user_id)
  };
  
  const studentB = {
    ...students[1],
    users: users?.find(u => u.id === students[1].user_id)
  };

  console.log('Student A:', studentA.users.full_name, '(', studentA.users.email, ')');
  console.log('Student B:', studentB.users.full_name, '(', studentB.users.email, ')');
  console.log('');

  // Generate JWT token for Student A (simulating logged-in student)
  const studentAToken = jwt.sign(
    {
      userId: studentA.user_id,
      role: 'student'
    },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  // Create a Supabase client with Student A's auth token
  const studentAClient = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY,
    {
      global: {
        headers: {
          Authorization: `Bearer ${studentAToken}`
        }
      }
    }
  );

  console.log('🔍 Testing RLS Policies...\n');

  // Test 1: Student A tries to read their own student record
  console.log('Test 1: Student A reads OWN student record');
  const { data: ownData, error: ownError } = await studentAClient
    .from('students')
    .select('*')
    .eq('user_id', studentA.user_id)
    .single();

  if (ownData && !ownError) {
    console.log('   ✅ SUCCESS - Can read own data (EXPECTED)');
  } else {
    console.log('   ❌ FAIL - Cannot read own data (RLS too restrictive)');
    console.log('   Error:', ownError?.message);
  }

  // Test 2: Student A tries to read Student B's record (SHOULD FAIL)
  console.log('\nTest 2: Student A tries to read Student B\'s record');
  const { data: otherData, error: otherError } = await studentAClient
    .from('students')
    .select('*')
    .eq('user_id', studentB.user_id)
    .single();

  if (!otherData || otherError) {
    console.log('   ✅ SUCCESS - Access blocked (EXPECTED)');
    console.log('   Error:', otherError?.message || 'No data returned');
  } else {
    console.log('   ❌ CRITICAL SECURITY BUG - Can read other student data!');
    console.log('   Leaked data:', otherData);
  }

  // Test 3: Student A tries to read all students (SHOULD FAIL or only return own)
  console.log('\nTest 3: Student A tries to read ALL students');
  const { data: allStudents, error: allError } = await studentAClient
    .from('students')
    .select('id, user_id, university_name');

  if (!allStudents || allStudents.length === 0) {
    console.log('   ✅ SUCCESS - No access to any students (EXPECTED)');
  } else if (allStudents.length === 1 && allStudents[0].user_id === studentA.user_id) {
    console.log('   ✅ SUCCESS - Only sees own record (EXPECTED)');
  } else {
    console.log('   ❌ CRITICAL SECURITY BUG - Can see multiple students!');
    console.log('   Returned', allStudents.length, 'records:', allStudents.map(s => s.user_id));
  }

  // Test 4: Student A tries to read Student B's journal entries
  console.log('\nTest 4: Student A tries to read Student B\'s journal');
  const { data: journals, error: journalError } = await studentAClient
    .from('journals')
    .select('*')
    .eq('student_id', studentB.id);

  if (!journals || journals.length === 0 || journalError) {
    console.log('   ✅ SUCCESS - Cannot read other student\'s journal (EXPECTED)');
  } else {
    console.log('   ❌ CRITICAL SECURITY BUG - Can read other student\'s journal!');
    console.log('   Leaked journal entries:', journals.length);
  }

  // Test 5: Check RLS is actually enabled
  console.log('\n🔍 Verifying RLS is enabled on tables...');
  const { data: rlsStatus } = await supabase.rpc('check_rls_enabled');
  
  if (rlsStatus) {
    console.log('   ✅ RLS enabled on critical tables');
  } else {
    console.log('   ⚠️  Could not verify RLS status');
  }

  // Final verdict
  console.log('\n=== TEST 6.1 RESULTS ===');
  const tests = [
    { name: 'Student can read own data', pass: ownData && !ownError },
    { name: 'Student CANNOT read other student data', pass: !otherData || otherError },
    { name: 'Student CANNOT list all students', pass: !allStudents || allStudents.length <= 1 },
    { name: 'Student CANNOT read other journal entries', pass: !journals || journals.length === 0 || journalError }
  ];

  tests.forEach(test => {
    console.log(test.pass ? `✅ ${test.name}` : `❌ ${test.name}`);
  });

  const allPassed = tests.every(t => t.pass);
  console.log(allPassed ? '\n🎉 TEST 6.1 PASSED - RLS working correctly!' : '\n❌ TEST 6.1 FAILED - RLS vulnerabilities found!');
}

testRLSCrossStudentAccess().catch(console.error);
