// ============================================================================
// PHASE 3 PRE-TEST: Single User Password Migration Test
// ============================================================================
// This script tests password migration for ONE user before running full migration
// Test user: poly@hawassacollege.edu.et / college123
// ============================================================================

import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import { BSON } from 'bson';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../.env') });

// ============================================================================
// Configuration
// ============================================================================
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

const TEST_EMAIL = 'poly@hawassacollege.edu.et';
const TEST_PASSWORD = 'college123'; // Real plaintext password for testing login

// ============================================================================
// Initialize Supabase Clients
// ============================================================================
// Service role client (bypasses RLS, used for admin operations)
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Anon client (used for testing login like a real user)
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

console.log('🔧 Supabase clients initialized');
console.log(`   URL: ${SUPABASE_URL}`);
console.log(`   Test user: ${TEST_EMAIL}`);
console.log('');

// ============================================================================
// STEP 1: Read MongoDB backup and find test user
// ============================================================================
async function readMongoDBBackup() {
  console.log('📂 STEP 1: Reading MongoDB backup...');
  
  const backupPath = join(__dirname, '../../mongodb-backup-2026-07-22/rori-hotel/users.bson');
  const bsonData = fs.readFileSync(backupPath);
  
  // Parse BSON file
  const users = [];
  let offset = 0;
  
  while (offset < bsonData.length) {
    try {
      const docSize = bsonData.readInt32LE(offset);
      const docBuffer = bsonData.slice(offset, offset + docSize);
      const doc = BSON.deserialize(docBuffer);
      users.push(doc);
      offset += docSize;
    } catch (err) {
      break; // End of valid documents
    }
  }
  
  console.log(`   Found ${users.length} users in MongoDB backup`);
  
  // Find test user
  const testUser = users.find(u => u.email === TEST_EMAIL);
  
  if (!testUser) {
    console.error(`   ❌ Test user ${TEST_EMAIL} not found in backup!`);
    process.exit(1);
  }
  
  console.log(`   ✅ Found test user: ${testUser.fullName} (${testUser.email})`);
  console.log(`   Role: ${testUser.role}`);
  console.log(`   Bcrypt hash: ${testUser.password.substring(0, 20)}...`);
  console.log('');
  
  return testUser;
}

// ============================================================================
// STEP 2: Create auth.users entry with temporary password
// ============================================================================
async function createAuthUser(mongoUser) {
  console.log('🔐 STEP 2: Creating auth.users entry with temporary password...');
  
  // First, check if user already exists and delete it
  const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
  const existingUser = existingUsers.users.find(u => u.email === mongoUser.email);
  
  if (existingUser) {
    console.log(`   ⚠️ User already exists (UUID: ${existingUser.id}), deleting first...`);
    await supabaseAdmin.auth.admin.deleteUser(existingUser.id);
    // Also delete from public.users if exists
    await supabaseAdmin.from('users').delete().eq('id', existingUser.id);
    console.log(`   ✅ Existing user cleaned up`);
  }
  
  // Generate random temporary password
  const tempPassword = Math.random().toString(36).slice(-16);
  
  const { data: authUser, error } = await supabaseAdmin.auth.admin.createUser({
    email: mongoUser.email,
    password: tempPassword, // Temporary password (will be replaced)
    email_confirm: true, // Skip email verification
    user_metadata: {
      full_name: mongoUser.fullName,
      role: mongoUser.role
    }
  });
  
  if (error) {
    console.error(`   ❌ Failed to create auth user: ${error.message}`);
    throw error;
  }
  
  console.log(`   ✅ Auth user created with UUID: ${authUser.user.id}`);
  console.log(`   Temp password: ${tempPassword.substring(0, 8)}... (will be replaced)`);
  console.log('');
  
  return authUser.user;
}

// ============================================================================
// STEP 3: Replace temporary password with real bcrypt hash via SQL
// ============================================================================
async function updatePasswordHash(authUserId, bcryptHash) {
  console.log('🔄 STEP 3: Replacing temp password with real bcrypt hash...');
  console.log(`   Auth user ID: ${authUserId}`);
  console.log(`   Bcrypt hash: ${bcryptHash.substring(0, 20)}...`);
  
  // Retry logic for network issues
  let retries = 3;
  let lastError = null;
  
  while (retries > 0) {
    try {
      // Use the SQL function to update auth.users encrypted_password
      const { data, error } = await supabaseAdmin.rpc('update_auth_password', {
        user_id: authUserId,
        bcrypt_hash: bcryptHash
      });
      
      if (error) {
        // Check if it's a function not found error
        if (error.message.includes('function') || error.code === '42883') {
          console.error(`   ❌ SQL function not found: ${error.message}`);
          console.log('');
          console.log('   📋 MANUAL STEP REQUIRED:');
          console.log('   The SQL function does not exist. Please run this in Supabase SQL Editor:');
          console.log('');
          console.log('   File: supabase-migration/scripts/update_auth_password.sql');
          console.log('');
          console.log('   Or copy/paste this:');
          console.log('');
          console.log('   CREATE OR REPLACE FUNCTION update_auth_password(');
          console.log('     user_id uuid, bcrypt_hash text');
          console.log('   ) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$');
          console.log('   BEGIN');
          console.log('     UPDATE auth.users SET encrypted_password = bcrypt_hash WHERE id = user_id;');
          console.log('   END; $$;');
          console.log('');
          console.log('   GRANT EXECUTE ON FUNCTION update_auth_password(uuid, text) TO service_role;');
          console.log('');
          throw error;
        }
        
        // Network or temporary error - retry
        lastError = error;
        retries--;
        if (retries > 0) {
          console.log(`   ⚠️ Network error, retrying... (${retries} attempts left)`);
          await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
          continue;
        }
        throw error;
      }
      
      // Success!
      console.log(`   ✅ Password hash updated successfully`);
      console.log('');
      return;
      
    } catch (err) {
      lastError = err;
      retries--;
      if (retries > 0) {
        console.log(`   ⚠️ Error occurred, retrying... (${retries} attempts left)`);
        await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
      }
    }
  }
  
  // All retries failed
  console.error(`   ❌ Failed after multiple retries: ${lastError.message}`);
  throw lastError;
}

// ============================================================================
// STEP 4: Test login with real password
// ============================================================================
async function testLogin(email, password) {
  console.log('🔑 STEP 4: Testing login with REAL password...');
  console.log(`   Email: ${email}`);
  console.log(`   Password: ${password}`);
  console.log('');
  
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: email,
    password: password
  });
  
  if (error) {
    console.error(`   ❌ LOGIN FAILED: ${error.message}`);
    console.error(`   Error details:`, error);
    return false;
  }
  
  console.log('   ✅ LOGIN SUCCESSFUL!');
  console.log('');
  console.log('📊 LOGIN RESPONSE:');
  console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`   User ID: ${data.user.id}`);
  console.log(`   Email: ${data.user.email}`);
  console.log(`   Email Confirmed: ${data.user.email_confirmed_at ? 'Yes' : 'No'}`);
  console.log(`   Created At: ${data.user.created_at}`);
  console.log('');
  console.log('   User Metadata:');
  console.log(`      Full Name: ${data.user.user_metadata?.full_name || 'N/A'}`);
  console.log(`      Role: ${data.user.user_metadata?.role || 'N/A'}`);
  console.log('');
  console.log('   Session:');
  console.log(`      Access Token: ${data.session.access_token.substring(0, 40)}...`);
  console.log(`      Refresh Token: ${data.session.refresh_token.substring(0, 40)}...`);
  console.log(`      Token Type: ${data.session.token_type}`);
  console.log(`      Expires In: ${data.session.expires_in} seconds`);
  console.log(`      Expires At: ${new Date(data.session.expires_at * 1000).toISOString()}`);
  console.log('   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
  
  return true;
}

// ============================================================================
// STEP 5: Insert user into public.users table
// ============================================================================
async function insertPublicUser(authUser, mongoUser) {
  console.log('📝 STEP 5: Inserting user into public.users table...');
  
  const publicUserData = {
    id: authUser.id, // Same UUID as auth.users
    full_name: mongoUser.fullName,
    email: mongoUser.email,
    password_hash: mongoUser.password, // Store original bcrypt hash (temporary)
    role: mongoUser.role,
    college_name: mongoUser.collegeName || '',
    profile_photo: mongoUser.profilePhoto || null,
    photo_locked: mongoUser.photoLocked || false,
    is_banned: mongoUser.isBanned || false,
    banned_at: mongoUser.bannedAt || null,
    banned_by: mongoUser.bannedBy || null,
    ban_reason: mongoUser.banReason || null,
    // Flatten notifications object to columns
    email_notifications: mongoUser.notifications?.email ?? true,
    message_alerts: mongoUser.notifications?.message ?? true,
    application_alerts: mongoUser.notifications?.application ?? true,
    new_application_alerts: mongoUser.notifications?.newApplication ?? true,
    score_alerts: mongoUser.notifications?.score ?? true,
    created_at: mongoUser.createdAt || new Date().toISOString(),
    updated_at: mongoUser.updatedAt || new Date().toISOString()
  };
  
  const { data, error } = await supabaseAdmin
    .from('users')
    .insert(publicUserData)
    .select()
    .single();
  
  if (error) {
    console.error(`   ❌ Failed to insert public.users: ${error.message}`);
    throw error;
  }
  
  console.log(`   ✅ User inserted into public.users`);
  console.log(`   UUID: ${data.id}`);
  console.log(`   Name: ${data.full_name}`);
  console.log(`   Role: ${data.role}`);
  console.log('');
  
  return data;
}

// ============================================================================
// STEP 6: Cleanup test data
// ============================================================================
async function cleanup(authUserId) {
  console.log('🧹 STEP 6: Cleaning up test data...');
  
  // Delete from public.users
  const { error: publicError } = await supabaseAdmin
    .from('users')
    .delete()
    .eq('id', authUserId);
  
  if (publicError) {
    console.error(`   ⚠️ Failed to delete from public.users: ${publicError.message}`);
  } else {
    console.log(`   ✅ Deleted from public.users`);
  }
  
  // Delete from auth.users
  const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(authUserId);
  
  if (authError) {
    console.error(`   ⚠️ Failed to delete from auth.users: ${authError.message}`);
  } else {
    console.log(`   ✅ Deleted from auth.users`);
  }
  
  console.log('');
}

// ============================================================================
// Main Execution
// ============================================================================
async function main() {
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║  PHASE 3 PRE-TEST: Single User Password Migration Test        ║');
  console.log('║  Testing: poly@hawassacollege.edu.et / college123             ║');
  console.log('╚════════════════════════════════════════════════════════════════╝');
  console.log('');
  
  let authUserId = null;
  
  try {
    // Step 1: Read MongoDB backup
    const mongoUser = await readMongoDBBackup();
    
    // Step 2: Create auth user with temp password
    const authUser = await createAuthUser(mongoUser);
    authUserId = authUser.id;
    
    // Step 3: Update password hash
    await updatePasswordHash(authUser.id, mongoUser.password);
    
    // Step 4: Test login
    const loginSuccess = await testLogin(TEST_EMAIL, TEST_PASSWORD);
    
    if (!loginSuccess) {
      console.log('❌ TEST FAILED: Login unsuccessful');
      console.log('   The bcrypt hash replacement did not work correctly.');
      process.exit(1);
    }
    
    // Step 5: Insert into public.users (to test full flow)
    await insertPublicUser(authUser, mongoUser);
    
    // Success!
    console.log('╔════════════════════════════════════════════════════════════════╗');
    console.log('║  ✅ TEST PASSED!                                               ║');
    console.log('║                                                                ║');
    console.log('║  Password migration strategy confirmed:                       ║');
    console.log('║  1. Create auth user with temp password                       ║');
    console.log('║  2. Replace with real bcrypt hash via SQL                     ║');
    console.log('║  3. User can log in with original password                    ║');
    console.log('║  4. Session token is returned                                 ║');
    console.log('║                                                                ║');
    console.log('║  Ready to proceed with full migration!                        ║');
    console.log('╚════════════════════════════════════════════════════════════════╝');
    console.log('');
    
  } catch (error) {
    console.error('❌ TEST FAILED WITH ERROR:');
    console.error(error);
    process.exit(1);
  } finally {
    // Cleanup
    if (authUserId) {
      await cleanup(authUserId);
    }
  }
}

// Run the test
main();
