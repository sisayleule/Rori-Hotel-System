// Check all students in system
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkStudents() {
  console.log('\n=== Students in System ===\n');
  
  const { data: students } = await supabase
    .from('students')
    .select(`
      id,
      user_id,
      university_name,
      status,
      users!inner(email, full_name)
    `)
    .order('created_at', { ascending: false });
  
  console.log(`Total students: ${students?.length || 0}\n`);
  
  if (students && students.length > 0) {
    students.forEach((s, idx) => {
      console.log(`${idx + 1}. ${s.users.full_name}`);
      console.log(`   Email: ${s.users.email}`);
      console.log(`   University: ${s.university_name}`);
      console.log(`   Status: ${s.status}`);
      console.log(`   Student ID: ${s.id}`);
      console.log(`   User ID: ${s.user_id}\n`);
    });
  } else {
    console.log('No students found');
  }
}

checkStudents().catch(console.error);
