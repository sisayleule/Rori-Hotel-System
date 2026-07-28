// Check all users and students separately
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkAll() {
  console.log('\n=== USERS TABLE ===\n');
  
  const { data: users } = await supabase
    .from('users')
    .select('id, email, full_name, role')
    .eq('role', 'student')
    .order('created_at', { ascending: false });
  
  console.log(`Total student users: ${users?.length || 0}\n`);
  
  if (users && users.length > 0) {
    users.forEach((u, idx) => {
      console.log(`${idx + 1}. ${u.full_name} (${u.email})`);
      console.log(`   User ID: ${u.id}\n`);
    });
  }
  
  console.log('\n=== STUDENTS TABLE ===\n');
  
  const { data: students, error } = await supabase
    .from('students')
    .select('*')
    .order('created_at', { ascending: false });
  
  console.log(`Total student records: ${students?.length || 0}`);
  if (error) console.log('Error:', error.message);
  
  if (students && students.length > 0) {
    students.forEach((s, idx) => {
      console.log(`\n${idx + 1}. Student ID: ${s.id}`);
      console.log(`   User ID: ${s.user_id}`);
      console.log(`   University: ${s.university_name}`);
      console.log(`   Status: ${s.status}`);
    });
  }
  
  // Check if there's a mismatch
  if (users && users.length > 0 && (!students || students.length === 0)) {
    console.log('\n⚠️  WARNING: Student users exist but no student records found!');
    console.log('This suggests students table records are missing.');
  }
}

checkAll().catch(console.error);
