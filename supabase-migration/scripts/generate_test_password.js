// Generate bcrypt hash for test password
import bcrypt from 'bcrypt';

const plainPassword = 'TestStudent2026!';

bcrypt.hash(plainPassword, 10, (err, hash) => {
  if (err) {
    console.error('Error:', err);
    return;
  }
  
  console.log('\n╔════════════════════════════════════════════════════════════════════╗');
  console.log('║              TEST PASSWORD HASH GENERATED                          ║');
  console.log('╚════════════════════════════════════════════════════════════════════╝\n');
  console.log(`Plain Password: ${plainPassword}`);
  console.log(`Bcrypt Hash: ${hash}\n`);
  console.log('Run this SQL in Supabase to update the test student:');
  console.log('');
  console.log(`-- Find the user first`);
  console.log(`SELECT id, email FROM auth.users WHERE email = 'browser.test.student@gmail.com';`);
  console.log('');
  console.log(`-- Then update (replace <USER_ID> with the actual UUID from above):`);
  console.log(`SELECT update_auth_password('<USER_ID>', '${hash}');`);
  console.log('');
});
