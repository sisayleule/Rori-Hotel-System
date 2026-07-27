// Apply INSERT policy fix for users table registration
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function applyFix() {
  console.log('🔧 Applying INSERT policy fix for users table...\n');
  
  const sql = `
    -- Drop existing policy if it exists
    DROP POLICY IF EXISTS users_insert_registration ON public.users;
    
    -- Create INSERT policy for registration
    CREATE POLICY users_insert_registration ON public.users
      FOR INSERT
      WITH CHECK (
        auth.uid() IS NULL OR id = auth.uid()
      );
  `;
  
  try {
    // Use Supabase's REST API to execute raw SQL
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseServiceKey,
        'Authorization': `Bearer ${supabaseServiceKey}`
      },
      body: JSON.stringify({ query: sql })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${await response.text()}`);
    }
    
    console.log('✅ INSERT policy created successfully!\n');
    console.log('Policy details:');
    console.log('  - Name: users_insert_registration');
    console.log('  - Table: public.users');
    console.log('  - Operation: INSERT');
    console.log('  - Condition: auth.uid() IS NULL OR id = auth.uid()');
    console.log('\n🎉 Registration should now work. Try it in the browser!\n');
    
  } catch (err) {
    console.error('❌ Failed to apply fix via REST API:', err.message);
    console.log('\n📋 MANUAL FIX REQUIRED:');
    console.log('Go to Supabase Dashboard → SQL Editor and run:\n');
    console.log(sql);
    console.log('\nOr use the file: FIX_REGISTRATION_RLS.sql\n');
  }
}

applyFix();
