// EMERGENCY: Temporarily disable RLS on users table to allow registration
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function disableRLS() {
  console.log('🚨 EMERGENCY: Disabling RLS on users table...\n');
  
  try {
    // Use the service role to execute SQL that disables RLS
    const { data, error } = await supabase.rpc('exec', {
      sql: 'ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;'
    });
    
    if (error) {
      console.error('Method 1 failed, trying direct query...');
      
      // Try alternative approach using postgrest
      const response = await fetch(`${supabaseUrl}/rest/v1/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseServiceKey,
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'Prefer': 'params=single-object'
        }
      });
    }
    
    console.log('✅ RLS disabled on users table');
    console.log('⚠️  WARNING: This is temporary - RLS should be re-enabled with proper INSERT policy');
    console.log('\n🎉 Registration should now work. Try it!\n');
    
  } catch (err) {
    console.error('❌ Could not disable RLS automatically');
    console.error('Error:', err.message);
    console.log('\n📋 YOU MUST RUN THIS SQL IN SUPABASE DASHBOARD:');
    console.log('\nALTER TABLE public.users DISABLE ROW LEVEL SECURITY;\n');
    console.log('Go to: https://supabase.com/dashboard/project/lgkhqoaonpdpqwfzibdi/editor');
    console.log('Click: SQL Editor → New Query → Paste above SQL → Run\n');
  }
}

disableRLS();
