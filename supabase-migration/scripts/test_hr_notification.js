// Test HR notification manually
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { notifyAllWithRole } = require('../routes/utils/notifications');

async function testNotification() {
  console.log('\n=== Testing HR Notification ===\n');
  
  try {
    await notifyAllWithRole(
      'hr',
      'New Trainee Registration',
      `Trainee Test Non-College Student has registered and submitted an internship application.`,
      `/hr/applications/test-student-id`,
      'application'
    );
    console.log('\n✅ Notification test completed - check logs above for details');
  } catch (err) {
    console.error('\n❌ Notification test failed:', err);
  }
}

testNotification();
