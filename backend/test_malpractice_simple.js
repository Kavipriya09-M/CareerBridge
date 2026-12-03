// Simple test script for malpractice API without auth
const axios = require('axios');

async function testMalpracticeSimple() {
  const API_URL = 'http://localhost:5000/api';
  
  console.log('Testing Malpractice API endpoints (simple)...\n');
  
  try {
    // Test if route exists at all
    console.log('1. Testing route availability...');
    try {
      const response = await axios.get(`${API_URL}/malpractice`);
      console.log('✓ Malpractice base route:', response.data);
    } catch (err) {
      console.log('✗ Malpractice base route:', err.response?.status || err.message, err.response?.data?.message || '');
    }
    
    // Test POST without auth (should fail with auth error, not "not found")
    console.log('\n2. Testing POST without auth...');
    try {
      const response = await axios.post(`${API_URL}/malpractice/record`, {
        test: 'data'
      });
      console.log('✓ POST without auth (unexpected success):', response.data);
    } catch (err) {
      const status = err.response?.status;
      const message = err.response?.data?.message || err.message;
      console.log(`✗ POST without auth - Status: ${status}, Message: ${message}`);
      
      if (status === 401) {
        console.log('  ✓ Good - Got authentication error (expected)');
      } else if (status === 404) {
        console.log('  ✗ Bad - Route not found (should be 401 for auth error)');
      }
    }
    
    // Check server logs by hitting a known endpoint
    console.log('\n3. Testing known endpoint for comparison...');
    try {
      const response = await axios.get(`${API_URL}/auth`);
      console.log('✓ Auth route:', response.data);
    } catch (err) {
      console.log('✗ Auth route:', err.response?.status || err.message);
    }
    
  } catch (error) {
    console.error('Unexpected error:', error.message);
  }
}

testMalpracticeSimple();