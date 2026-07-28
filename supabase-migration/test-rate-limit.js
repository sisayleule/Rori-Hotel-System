// Test script to verify rate limiting on auth endpoints
// Rate limit: 20 requests per 15 minutes
// This script makes 21 login attempts to trigger the rate limiter

const axios = require('axios');

const API_URL = 'http://localhost:5001/api';

async function testRateLimit() {
  console.log('=== RATE LIMIT TEST START ===');
  console.log('Configured limit: 20 requests per 15 minutes');
  console.log('Attempting 21 login requests...\n');
  
  const results = [];
  
  for (let i = 1; i <= 21; i++) {
    try {
      const response = await axios.post(`${API_URL}/auth/login`, {
        email: 'test@example.com',
        password: 'wrongpassword'
      }, {
        validateStatus: () => true // Accept any status code
      });
      
      results.push({
        attempt: i,
        status: response.status,
        message: response.data?.message || response.data,
        headers: {
          'ratelimit-limit': response.headers['ratelimit-limit'],
          'ratelimit-remaining': response.headers['ratelimit-remaining'],
          'ratelimit-reset': response.headers['ratelimit-reset']
        }
      });
      
      console.log(`Attempt ${i}: ${response.status} - ${response.data?.message || JSON.stringify(response.data)}`);
      
      if (response.headers['ratelimit-remaining']) {
        console.log(`  → Remaining: ${response.headers['ratelimit-remaining']}`);
      }
      
      // Small delay to avoid overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 100));
      
    } catch (error) {
      console.error(`Attempt ${i} ERROR:`, error.message);
      results.push({
        attempt: i,
        error: error.message
      });
    }
  }
  
  console.log('\n=== TEST RESULTS ===');
  console.log(`Total attempts: ${results.length}`);
  
  const blocked = results.filter(r => r.status === 429);
  console.log(`Blocked (429): ${blocked.length}`);
  
  const allowed = results.filter(r => r.status && r.status !== 429);
  console.log(`Allowed: ${allowed.length}`);
  
  if (blocked.length > 0) {
    console.log('\n=== FIRST BLOCKED REQUEST ===');
    console.log(JSON.stringify(blocked[0], null, 2));
  }
  
  console.log('\n=== RATE LIMIT TEST COMPLETE ===');
}

testRateLimit().catch(console.error);
