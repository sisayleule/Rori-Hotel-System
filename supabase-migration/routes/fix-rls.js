// TEMPORARY EMERGENCY FIX ENDPOINT - Add RLS INSERT policy
const express = require('express');
const router = express.Router();
const supabase = require('./utils/supabaseClient');

// Emergency fix endpoint to add INSERT policy
router.post('/emergency-fix-rls', async (req, res) => {
  try {
    console.log('🚨 EMERGENCY: Applying RLS INSERT policy fix...');
    
    // Drop existing policy
    await supabase.rpc('exec_raw_sql', {
      sql: 'DROP POLICY IF EXISTS users_insert_registration ON public.users;'
    }).catch(() => {
      console.log('No existing policy to drop (this is fine)');
    });
    
    // Create INSERT policy
    const { error } = await supabase.rpc('exec_raw_sql', {
      sql: `CREATE POLICY users_insert_registration ON public.users
            FOR INSERT
            WITH CHECK (auth.uid() IS NULL OR id = auth.uid());`
    });
    
    if (error) {
      throw error;
    }
    
    console.log('✅ RLS INSERT policy created successfully!');
    
    res.status(200).json({
      success: true,
      message: 'RLS INSERT policy added - registration should now work'
    });
    
  } catch (err) {
    console.error('❌ Failed to add RLS policy:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to apply fix - manual SQL required',
      error: err.message,
      sql: `
DROP POLICY IF EXISTS users_insert_registration ON public.users;
CREATE POLICY users_insert_registration ON public.users
  FOR INSERT
  WITH CHECK (auth.uid() IS NULL OR id = auth.uid());
`
    });
  }
});

module.exports = router;
