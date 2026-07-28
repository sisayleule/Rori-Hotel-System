// Check messages in database
const supabase = require('./routes/utils/supabaseClient');

async function checkMessages() {
  console.log('Checking messages in database...\n');
  
  // Get student user
  const { data: student } = await supabase
    .from('users')
    .select('id, email, role')
    .eq('email', 'browser.test.student@gmail.com')
    .single();
  
  console.log('Test student:', student);
  
  // Get HR user
  const { data: hrUsers } = await supabase
    .from('users')
    .select('id, email, role')
    .eq('role', 'hr');
  
  console.log('HR user:', hrUsers?.[0]);
  
  if (!student || !hrUsers?.[0]) {
    console.log('Missing users - cannot check messages');
    return;
  }
  
  const hrId = hrUsers[0].id;
  const studentId = student.id;
  
  // Get messages between them
  const { data: messages, error } = await supabase
    .from('messages')
    .select('*')
    .or(`and(sender_id.eq.${studentId},receiver_id.eq.${hrId}),and(sender_id.eq.${hrId},receiver_id.eq.${studentId})`)
    .order('created_at', { ascending: true });
  
  console.log('\nMessages between student and HR:');
  console.log('Count:', messages?.length || 0);
  console.log('Error:', error);
  
  if (messages && messages.length > 0) {
    console.log('\nMessage details:');
    messages.forEach((msg, idx) => {
      console.log(`\nMessage ${idx + 1}:`);
      console.log('  ID:', msg.id);
      console.log('  Sender:', msg.sender_id === studentId ? 'Student' : 'HR');
      console.log('  Message text:', msg.message);
      console.log('  Created:', msg.created_at);
      console.log('  Read:', msg.is_read);
    });
  }
}

checkMessages()
  .then(() => {
    console.log('\nCheck complete');
    process.exit(0);
  })
  .catch(err => {
    console.error('Check failed:', err);
    process.exit(1);
  });
