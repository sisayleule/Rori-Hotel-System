// Fix users table INSERT policy for registration
require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: 'aws-0-us-east-1.pooler.supabase.com',
  port: 6543,
  user: 'postgres.zexskmccjrbwtbmtewzh',
  password: 'Hawassa@2026',
  database: 'postgres',
  ssl: { rejectUnauthorized: false }
});

async function fixInsertPolicy() {
  console.log('Adding INSERT policy for users table registration...');
  
  const sql = `
    -- Drop existing policy if it exists
    DROP POLICY IF EXISTS users_insert_registration ON public.users;
    
    -- Create new INSERT policy for registration
    CREATE POLICY users_insert_registration ON public.users
      FOR INSERT
      WITH CHECK (
        auth.uid() IS NULL OR id = auth.uid()
      );
  `;
  
  try {
    await pool.query(sql);
    console.log('✅ INSERT policy added successfully!');
    console.log('Registration should now work.');
  } catch (err) {
    console.error('❌ Failed to add policy:', err.message);
    console.error('Full error:', err);
  } finally {
    await pool.end();
  }
}

fixInsertPolicy();
