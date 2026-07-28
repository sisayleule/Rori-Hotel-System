// Check which college managers exist in the system
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkManagers() {
  console.log('\n=== College Managers in System ===\n');
  
  const { data: managers } = await supabase
    .from('users')
    .select('id, email, full_name, college_name')
    .eq('role', 'college_manager')
    .order('college_name');
  
  if (managers && managers.length > 0) {
    managers.forEach(m => {
      console.log(`✅ ${m.full_name}`);
      console.log(`   Email: ${m.email}`);
      console.log(`   College: ${m.college_name}`);
      console.log(`   ID: ${m.id}\n`);
    });
  } else {
    console.log('⚠️  No college managers found');
  }
}

checkManagers().catch(console.error);
