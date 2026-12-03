// Test script for monitoring API
const axios = require('axios');

async function testMonitoringAPI() {
  const API_URL = 'http://localhost:5000/api';
  
  console.log('Testing Monitoring API endpoints...\n');
  
  try {
    // First, let's see if we can get any existing data
    console.log('1. Testing CDC dashboard endpoint (requires auth)...');
    try {
      const response = await axios.get(`${API_URL}/monitoring/cdc/dashboard`);
      console.log('✓ CDC dashboard accessible:', response.data.summary);
    } catch (err) {
      console.log('✗ CDC dashboard error (expected without auth):', err.response?.status || err.message);
    }
    
    // Test endpoint structure
    console.log('\n2. Testing endpoint structure...');
    try {
      const response = await axios.get(`${API_URL}/monitoring`);
      console.log('✓ Monitoring base route:', response.data);
    } catch (err) {
      console.log('✗ Monitoring base route (expected 404):', err.response?.status || err.message);
    }
    
    // Check if we can access a specific monitoring endpoint
    console.log('\n3. Testing with a test assessment ID...');
    const testAssessmentId = 'test123'; // This will fail, but shows the API response
    try {
      const response = await axios.post(`${API_URL}/monitoring/${testAssessmentId}`, {
        eventType: 'test',
        details: 'Test monitoring event',
        severity: 'low',
        duration: 5
      });
      console.log('✓ Test monitoring event created:', response.data);
    } catch (err) {
      console.log('✗ Test monitoring event error (expected):', err.response?.status || err.message);
    }
    
    console.log('\n4. Testing server health...');
    try {
      const response = await axios.get(`http://localhost:5000/`);
      console.log('✓ Server is running');
    } catch (err) {
      console.log('✗ Server not reachable:', err.message);
    }
    
  } catch (error) {
    console.error('Unexpected error:', error.message);
  }
}

// Run test
testMonitoringAPI();