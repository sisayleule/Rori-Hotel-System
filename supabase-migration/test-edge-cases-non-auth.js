// Test edge cases on non-rate-limited endpoints
const axios = require('axios');

const API_URL = 'http://localhost:5001/api';

async function testEdgeCases() {
  console.log('=== EDGE CASE INPUT TESTING (Non-Auth Endpoints) ===\n');
  
  const tests = [];
  
  // First, login to get a valid token
  console.log('Getting valid auth token...');
  const loginResponse = await axios.post(`${API_URL}/auth/login`, {
    email: 'hr@rorihotel.com',
    password: 'hr123456'
  });
  const token = loginResponse.data.token;
  console.log('Token obtained\n');
  
  // Test 1: Invalid UUID in URL parameter
  console.log('Test 1: Invalid UUID in GET request');
  try {
    const response = await axios.get(`${API_URL}/applications/not-a-uuid-123`, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true
    });
    tests.push({
      test: 'Invalid UUID in URL',
      endpoint: 'GET /applications/not-a-uuid-123',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Invalid UUID', error: error.message });
  }
  
  // Test 2: Empty required field in POST
  console.log('Test 2: Empty required field (POST /messages with empty body)');
  try {
    const response = await axios.post(`${API_URL}/messages`, {
      receiverId: '6541518a-2933-4d70-982c-f2b901df44a8',
      body: ''  // Empty message body
    }, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true
    });
    tests.push({
      test: 'Empty message body',
      endpoint: 'POST /messages',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Empty message body', error: error.message });
  }
  
  // Test 3: Missing required field
  console.log('Test 3: Missing required field (POST /messages without receiverId)');
  try {
    const response = await axios.post(`${API_URL}/messages`, {
      body: 'Test message'
      // Missing receiverId
    }, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true
    });
    tests.push({
      test: 'Missing receiverId',
      endpoint: 'POST /messages',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Missing receiverId', error: error.message });
  }
  
  // Test 4: Invalid UUID format
  console.log('Test 4: Invalid UUID format (POST /messages with malformed receiverId)');
  try {
    const response = await axios.post(`${API_URL}/messages`, {
      receiverId: 'not-a-uuid',
      body: 'Test message'
    }, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true
    });
    tests.push({
      test: 'Malformed receiverId UUID',
      endpoint: 'POST /messages',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Malformed UUID', error: error.message });
  }
  
  // Test 5: Oversized string (very long message)
  console.log('Test 5: Oversized input (100KB message body)');
  try {
    const response = await axios.post(`${API_URL}/messages`, {
      receiverId: '6541518a-2933-4d70-982c-f2b901df44a8',
      body: 'A'.repeat(100 * 1024) // 100KB message
    }, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true
    });
    tests.push({
      test: 'Oversized message (100KB)',
      endpoint: 'POST /messages',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data).substring(0, 100)}...\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Oversized message', error: error.message });
  }
  
  // Test 6: Non-existent UUID (valid format but doesn't exist)
  console.log('Test 6: Non-existent UUID (valid format but not in database)');
  try {
    const response = await axios.get(`${API_URL}/applications/00000000-0000-0000-0000-000000000000`, {
      headers: { Authorization: `Bearer ${token}` },
      validateStatus: () => true
    });
    tests.push({
      test: 'Non-existent UUID',
      endpoint: 'GET /applications/{uuid}',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Non-existent UUID', error: error.message });
  }
  
  console.log('=== TEST SUMMARY ===');
  console.log(`Total tests: ${tests.length}`);
  tests.forEach((t, i) => {
    console.log(`${i + 1}. ${t.test}: ${t.status || 'ERROR'}`);
    console.log(`   Endpoint: ${t.endpoint || 'N/A'}`);
    console.log(`   Response: ${t.data?.message || t.error || JSON.stringify(t.data)}\n`);
  });
  
  console.log('=== EDGE CASE TESTING COMPLETE ===');
}

testEdgeCases().catch(console.error);
