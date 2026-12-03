// Test script for malpractice API
const axios = require('axios');

async function testMalpracticeAPI() {
  const API_URL = 'http://localhost:5000/api';
  
  console.log('Testing Malpractice API endpoints...\n');
  
  try {
    // First, login as a student to get JWT token
    console.log('1. Logging in as student...');
    let studentToken = '';
    try {
      const loginResponse = await axios.post(`${API_URL}/auth/login`, {
        email: 'student@placementpro.com',
        password: 'student123'
      });
      
      if (loginResponse.data.token) {
        studentToken = loginResponse.data.token;
        console.log('✓ Student login successful');
        console.log(`  Student ID: ${loginResponse.data.user._id}`);
        console.log(`  Student Name: ${loginResponse.data.user.name}`);
      }
    } catch (err) {
      console.log('✗ Student login failed:', err.response?.data?.message || err.message);
      return;
    }
    
    // Test TAB_SWITCH incident
    console.log('\n2. Testing TAB_SWITCH incident...');
    const tabSwitchData = {
      studentId: '22CS001',
      registerNumber: '912222104045',
      studentName: 'Kavipriya M',
      department: 'CSE',
      assessmentId: 'test_assessment_001',
      assessmentName: 'Aptitude Assessment - Round 1',
      taskId: null,
      violationType: 'TAB_SWITCH',
      violationDescription: 'Student switched away from assessment tab',
      detectionData: {
        timestamp: new Date().toISOString(),
        tabSwitchCount: 1,
        eventSource: 'browser_event',
        userAgent: 'Test Agent'
      },
      warningLevel: 'LOW',
      warningCount: 1,
      isRepeatViolation: false,
      sessionId: 'test_session_001',
      userAgent: 'Test Agent'
    };
    
    try {
      const response = await axios.post(`${API_URL}/malpractice/record`, tabSwitchData, {
        headers: {
          'Authorization': `Bearer ${studentToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('✓ TAB_SWITCH incident recorded successfully');
      console.log(`  Incident ID: ${response.data.data._id}`);
      console.log(`  Status: ${response.data.data.status}`);
      console.log(`  Auto-flagged: ${response.data.autoFlagged}`);
      console.log(`  Violation count: ${response.data.violationCount}`);
      
    } catch (err) {
      console.log('✗ TAB_SWITCH incident failed:', err.response?.data?.message || err.message);
      if (err.response?.data?.error) {
        console.log(`  Error details: ${err.response.data.error}`);
      }
    }
    
    // Test MOBILE_PHONE incident
    console.log('\n3. Testing MOBILE_PHONE incident...');
    const mobilePhoneData = {
      studentId: '22CS001',
      registerNumber: '912222104045',
      studentName: 'Kavipriya M',
      department: 'CSE',
      assessmentId: 'test_assessment_001',
      assessmentName: 'Aptitude Assessment - Round 1',
      taskId: null,
      violationType: 'MOBILE_PHONE',
      violationDescription: 'Mobile phone detected during assessment',
      detectionData: {
        timestamp: new Date().toISOString(),
        confidence: 0.85,
        objectType: 'mobile_phone',
        coordinates: {
          x: 50,
          y: 50,
          width: 100,
          height: 100
        },
        eventSource: 'tensorflow_detection',
        userAgent: 'Test Agent'
      },
      warningLevel: 'HIGH',
      warningCount: 2,
      isRepeatViolation: true,
      sessionId: 'test_session_001',
      userAgent: 'Test Agent'
    };
    
    try {
      const response = await axios.post(`${API_URL}/malpractice/record`, mobilePhoneData, {
        headers: {
          'Authorization': `Bearer ${studentToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('✓ MOBILE_PHONE incident recorded successfully');
      console.log(`  Incident ID: ${response.data.data._id}`);
      console.log(`  Status: ${response.data.data.status}`);
      console.log(`  Auto-flagged: ${response.data.autoFlagged}`);
      console.log(`  Violation count: ${response.data.violationCount}`);
      
    } catch (err) {
      console.log('✗ MOBILE_PHONE incident failed:', err.response?.data?.message || err.message);
      if (err.response?.data?.error) {
        console.log(`  Error details: ${err.response.data.error}`);
      }
    }
    
    // Test with real student ID from login
    console.log('\n4. Testing with actual student ID from authenticated user...');
    const realStudentData = {
      assessmentId: 'test_assessment_002',
      assessmentName: 'Coding Challenge - Arrays & Strings',
      violationType: 'TAB_SWITCH',
      violationDescription: 'Real student tab switch test',
      detectionData: {
        timestamp: new Date().toISOString(),
        tabSwitchCount: 3,
        eventSource: 'browser_event',
        userAgent: 'Test Agent'
      },
      // Student info will be taken from JWT token
    };
    
    try {
      const response = await axios.post(`${API_URL}/malpractice/record`, realStudentData, {
        headers: {
          'Authorization': `Bearer ${studentToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('✓ Real student incident recorded successfully');
      console.log(`  Student ID from token used: ${response.data.data.studentId}`);
      console.log(`  Register Number: ${response.data.data.registerNumber}`);
      console.log(`  Student Name: ${response.data.data.studentName}`);
      console.log(`  Department: ${response.data.data.department}`);
      
    } catch (err) {
      console.log('✗ Real student incident failed:', err.response?.data?.message || err.message);
      if (err.response?.data?.error) {
        console.log(`  Error details: ${err.response.data.error}`);
      }
    }
    
    // Test getting incidents as CDC admin
    console.log('\n5. Testing CDC admin access to incidents...');
    
    // First login as CDC admin
    let cdcToken = '';
    try {
      const cdcLoginResponse = await axios.post(`${API_URL}/auth/login`, {
        email: 'cdc@placementpro.com',
        password: 'cdc123'
      });
      
      if (cdcLoginResponse.data.token) {
        cdcToken = cdcLoginResponse.data.token;
        console.log('✓ CDC admin login successful');
      }
    } catch (err) {
      console.log('✗ CDC admin login failed:', err.response?.data?.message || err.message);
    }
    
    if (cdcToken) {
      try {
        const incidentsResponse = await axios.get(`${API_URL}/malpractice/incidents`, {
          headers: {
            'Authorization': `Bearer ${cdcToken}`,
            'Content-Type': 'application/json'
          }
        });
        
        console.log('✓ CDC incidents retrieved successfully');
        console.log(`  Total incidents: ${incidentsResponse.data.data.pagination.total}`);
        console.log(`  Page: ${incidentsResponse.data.data.pagination.page}`);
        console.log(`  Limit: ${incidentsResponse.data.data.pagination.limit}`);
        
        // Show sample incidents
        if (incidentsResponse.data.data.incidents && incidentsResponse.data.data.incidents.length > 0) {
          console.log('\n  Sample incidents:');
          incidentsResponse.data.data.incidents.slice(0, 3).forEach((incident, index) => {
            console.log(`    ${index + 1}. ${incident.studentName} - ${incident.violationType} - ${incident.status}`);
          });
        }
        
      } catch (err) {
        console.log('✗ CDC incidents retrieval failed:', err.response?.data?.message || err.message);
      }
    }
    
    // Test dashboard
    if (cdcToken) {
      console.log('\n6. Testing CDC dashboard...');
      try {
        const dashboardResponse = await axios.get(`${API_URL}/malpractice/dashboard`, {
          headers: {
            'Authorization': `Bearer ${cdcToken}`,
            'Content-Type': 'application/json'
          }
        });
        
        console.log('✓ CDC dashboard retrieved successfully');
        console.log(`  Pending review: ${dashboardResponse.data.data.counts.pending}`);
        console.log(`  Under review: ${dashboardResponse.data.data.counts.underReview}`);
        console.log(`  Confirmed: ${dashboardResponse.data.data.counts.confirmed}`);
        console.log(`  Dismissed: ${dashboardResponse.data.data.counts.dismissed}`);
        console.log(`  Auto-flagged: ${dashboardResponse.data.data.counts.autoFlagged}`);
        
      } catch (err) {
        console.log('✗ CDC dashboard failed:', err.response?.data?.message || err.message);
      }
    }
    
    console.log('\n=== Test Complete ===');
    
  } catch (error) {
    console.error('Unexpected error:', error.message);
  }
}

// Run test
testMalpracticeAPI();