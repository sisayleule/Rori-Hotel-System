// Check ALL HR notifications
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkNotifications() {
  console.log('\n=== Checking ALL HR Notifications ===\n');
  
  // Get HR user
  const { data: hrUsers } = await supabase
    .from('users')
    .select('id, email, full_name')
    .eq('role', 'hr');
  
  console.log('HR Users:', hrUsers);
  
  if (hrUsers && hrUsers.length > 0) {
    const hrId = hrUsers[0].id;
    
    // Get ALL notifications for this HR user
    const { data: allNotifs } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', hrId)
      .order('created_at', { ascending: false })
      .limit(10);
    
    console.log(`\nTotal notifications for HR: ${allNotifs?.length || 0}`);
    if (allNotifs && allNotifs.length > 0) {
      allNotifs.forEach(n => {
        console.log(`\n- ${n.title}`);
        console.log(`  Type: ${n.notification_type}`);
        console.log(`  Message: ${n.message}`);
        console.log(`  Created: ${n.created_at}`);
      });
    }
  }
}

checkNotifications().catch(console.error);
