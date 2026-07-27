// Test script to debug HR user lookup
const supabase = require('./routes/utils/supabaseClient');

async function testHRLookup() {
  console.log('Testing HR user lookup...\n');
  
  // Test 1: Simple query
  console.log('Test 1: Basic HR query');
  const { data: hrUsers, error: hrError } = await supabase
    .from('users')
    .select('id, email, role, full_name')
    .eq('role', 'hr');
  
  console.log('Result:', JSON.stringify({ hrUsers, hrError }, null, 2));
  console.log('hrUsers type:', typeof hrUsers);
  console.log('hrUsers is array:', Array.isArray(hrUsers));
  console.log('hrUsers length:', hrUsers?.length);
  console.log('hrUsers null check:', hrUsers === null);
  console.log('hrUsers undefined check:', hrUsers === undefined);
  console.log('hrUsers falsy check:', !hrUsers);
  
  console.log('\n---\n');
  
  // Test 2: Count HR users
  console.log('Test 2: Count HR users');
  const { count, error: countError } = await supabase
    .from('users')
    .select('*', { count: 'exact', head: true })
    .eq('role', 'hr');
  
  console.log('Count result:', { count, countError });
  
  console.log('\n---\n');
  
  // Test 3: Get all roles
  console.log('Test 3: All user roles');
  const { data: allUsers, error: allError } = await supabase
    .from('users')
    .select('id, email, role');
  
  console.log('All users:', JSON.stringify(allUsers, null, 2));
  console.log('Error:', allError);
}

testHRLookup()
  .then(() => {
    console.log('\nTest complete');
    process.exit(0);
  })
  .catch(err => {
    console.error('Test failed:', err);
    process.exit(1);
  });
