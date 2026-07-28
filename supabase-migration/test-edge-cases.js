// Test script to verify edge case input handling
// Tests malformed data, invalid UUIDs, empty required fields, oversized strings

const axios = require('axios');

const API_URL = 'http://localhost:5001/api';
const VALID_TOKEN = 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI0ZmY0Y2IyNy0wNTkzLTQ2ZTYtOTU1MC0yODM2MTMxNjkyZDgiLCJyb2xlIjoiaHIiLCJpYXQiOjE3Mzc5ODY3NTgsImV4cCI6MTczODU5MTU1OH0.nB9IkNYAU2wQPBqSXiRH5yiKjcF_1ERgH5OZXJCnL2s'; // HR token

async function testEdgeCases() {
  console.log('=== EDGE CASE INPUT TESTING ===\n');
  
  const tests = [];
  
  // Test 1: Invalid UUID format
  console.log('Test 1: Invalid UUID in URL parameter');
  try {
    const response = await axios.get(`${API_URL}/applications/not-a-uuid`, {
      headers: { Authorization: VALID_TOKEN },
      validateStatus: () => true
    });
    tests.push({
      test: 'Invalid UUID',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Invalid UUID', error: error.message });
  }
  
  // Test 2: Empty required field (login without password)
  console.log('Test 2: Empty required field (missing password)');
  try {
    const response = await axios.post(`${API_URL}/auth/login`, {
      email: 'test@example.com',
      password: ''
    }, {
      validateStatus: () => true
    });
    tests.push({
      test: 'Empty password',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Empty password', error: error.message });
  }
  
  // Test 3: Missing required field (login without email)
  console.log('Test 3: Missing required field (no email)');
  try {
    const response = await axios.post(`${API_URL}/auth/login`, {
      password: 'somepassword'
    }, {
      validateStatus: () => true
    });
    tests.push({
      test: 'Missing email',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Missing email', error: error.message });
  }
  
  // Test 4: Malformed email format
  console.log('Test 4: Malformed email format');
  try {
    const response = await axios.post(`${API_URL}/auth/login`, {
      email: 'not-an-email',
      password: 'somepassword'
    }, {
      validateStatus: () => true
    });
    tests.push({
      test: 'Malformed email',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Malformed email', error: error.message });
  }
  
  // Test 5: Oversized string (very long password)
  console.log('Test 5: Oversized input (10KB password)');
  try {
    const response = await axios.post(`${API_URL}/auth/login`, {
      email: 'test@example.com',
      password: 'A'.repeat(10 * 1024) // 10KB password
    }, {
      validateStatus: () => true
    });
    tests.push({
      test: 'Oversized password',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Oversized password', error: error.message });
  }
  
  // Test 6: SQL injection attempt (if not using parameterized queries)
  console.log('Test 6: SQL injection attempt');
  try {
    const response = await axios.post(`${API_URL}/auth/login`, {
      email: "admin'--",
      password: "' OR '1'='1"
    }, {
      validateStatus: () => true
    });
    tests.push({
      test: 'SQL injection',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'SQL injection', error: error.message });
  }
  
  // Test 7: Null/undefined in required field
  console.log('Test 7: Null value in required field');
  try {
    const response = await axios.post(`${API_URL}/auth/login`, {
      email: null,
      password: 'somepassword'
    }, {
      validateStatus: () => true
    });
    tests.push({
      test: 'Null email',
      status: response.status,
      data: response.data
    });
    console.log(`  Status: ${response.status}`);
    console.log(`  Response: ${JSON.stringify(response.data)}\n`);
  } catch (error) {
    console.log(`  Error: ${error.message}\n`);
    tests.push({ test: 'Null email', error: error.message });
  }
  
  console.log('=== TEST SUMMARY ===');
  console.log(`Total tests: ${tests.length}`);
  tests.forEach((t, i) => {
    console.log(`${i + 1}. ${t.test}: ${t.status || 'ERROR'} - ${t.data?.message || t.error || 'No message'}`);
  });
  
  console.log('\n=== EDGE CASE TESTING COMPLETE ===');
}

testEdgeCases().catch(console.error);
