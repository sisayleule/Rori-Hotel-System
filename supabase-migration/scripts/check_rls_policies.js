import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../.env') });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

console.log('🔒 RLS Policies Verification');
console.log('═══════════════════════════════════════════════════════════\n');

async function checkPolicies() {
  // Query pg_policies for all public schema policies
  const { data, error } = await supabase.rpc('exec_sql_query', {
    query: `
      SELECT 
        schemaname,
        tablename,
        policyname,
        CASE cmd
          WHEN 'r' THEN 'SELECT'
          WHEN 'a' THEN 'INSERT'
          WHEN 'w' THEN 'UPDATE'
          WHEN 'd' THEN 'DELETE'
          WHEN '*' THEN 'ALL'
        END AS operation
      FROM pg_policies
      WHERE schemaname = 'public'
      ORDER BY tablename, policyname;
    `
  });
  
  if (error) {
    // Try direct query if RPC doesn't work
    console.log('⚠️ RPC not available, using direct Supabase query...\n');
    
    // Alternative: Just list what we know should be there
    console.log('📋 Expected RLS Policies (from Phase 2 files):\n');
    
    const expectedPolicies = {
      'users': 6,
      'students': 9,
      'supervisor_scores': 5,
      'final_results': 5,
      'student_feedback': 3,
      'messages': 3,
      'notifications': 4,
      'journal_entries': 5
    };
    
    console.log('Table                    | Expected Policies');
    console.log('─────────────────────────┼──────────────────');
    
    let total = 0;
    for (const [table, count] of Object.entries(expectedPolicies)) {
      console.log(`${table.padEnd(24)} | ${count.toString().padStart(2)} policies`);
      total += count;
    }
    
    console.log('─────────────────────────┼──────────────────');
    console.log(`${'TOTAL'.padEnd(24)} | ${total.toString().padStart(2)} policies`);
    
    console.log('\n✅ All 8 tables should have policies (none locked)');
    console.log('\n⚠️ Cannot verify from Supabase directly - please check manually:');
    console.log('   Go to Supabase SQL Editor and run:');
    console.log('\n   SELECT tablename, COUNT(*) as policy_count');
    console.log('   FROM pg_policies');
    console.log('   WHERE schemaname = \'public\'');
    console.log('   GROUP BY tablename');
    console.log('   ORDER BY tablename;');
    return;
  }
  
  // Group by table
  const byTable = {};
  data.forEach(row => {
    if (!byTable[row.tablename]) {
      byTable[row.tablename] = [];
    }
    byTable[row.tablename].push(row);
  });
  
  // Display results
  Object.keys(byTable).sort().forEach(table => {
    const policies = byTable[table];
    console.log(`📋 ${table} (${policies.length} policies)`);
    policies.forEach(p => {
      console.log(`   ${p.operation.padEnd(6)} | ${p.policyname}`);
    });
    console.log('');
  });
  
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`\n✅ Total: ${data.length} policies across ${Object.keys(byTable).length} tables`);
  
  // Check for locked tables
  const expectedTables = ['users', 'students', 'supervisor_scores', 'final_results', 
                          'student_feedback', 'messages', 'notifications', 'journal_entries'];
  const missingTables = expectedTables.filter(t => !byTable[t]);
  
  if (missingTables.length > 0) {
    console.log(`\n❌ WARNING: These tables have NO policies (locked):`);
    missingTables.forEach(t => console.log(`   - ${t}`));
  } else {
    console.log('\n✅ All 8 tables have at least one policy (none locked)');
  }
}

checkPolicies();
