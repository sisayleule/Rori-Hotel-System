// ============================================================================
// SUPABASE CLIENT SINGLETON
// ============================================================================
// Creates and exports a single Supabase client instance using SERVICE ROLE KEY
// This client BYPASSES RLS policies - authorization is enforced manually in routes
// ============================================================================

const { createClient } = require('@supabase/supabase-js');

// Load environment variables
require('dotenv').config();

// Validate required environment variables
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    'Missing required environment variables: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set'
  );
}

// Create Supabase client with SERVICE ROLE KEY
// WARNING: This bypasses Row Level Security (RLS) policies
// All authorization must be manually enforced in route handlers
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,  // We're not using Supabase auth sessions
    persistSession: false,     // No session persistence needed
    detectSessionInUrl: false  // Not using OAuth flows
  },
  db: {
    schema: 'public'
  },
  global: {
    headers: {
      'apikey': SUPABASE_SERVICE_ROLE_KEY,
      'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
    }
  }
});

// Log initialization (only in development)
if (process.env.NODE_ENV !== 'production') {
  console.log('Supabase client initialized with service role key');
  console.log('⚠️  RLS policies are BYPASSED - manual authorization required in all routes');
}

// Export singleton instance
module.exports = supabase;
