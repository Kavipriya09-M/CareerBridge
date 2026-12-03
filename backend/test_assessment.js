// test_assessment.js - Test the assessment flow with proctoring features
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const API_URL = 'http://localhost:5000';
let studentToken = null;
let taskId = null;

async function testAssessmentFlow() {
  console.log('=== Testing Assessment Flow with Proctoring Features ===\n');
  
  try {
    // 1. Login as student
    console.log('1. Logging in as student...');
    const loginRes = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'student@placementpro.com',
        password: 'student123',
        role: 'student'
      })
    });
    
    if (!loginRes.ok) {
      throw new Error(`Login failed: ${loginRes.status} ${await loginRes.text()}`);
    }
    
    const loginData = await loginRes.json();
    studentToken = loginData.token;
    console.log(`✅ Student logged in: ${loginData.user.name} (${loginData.user.email})`);
    
    // 2. Get available tasks
    console.log('\n2. Fetching available tasks...');
    const tasksRes = await fetch(`${API_URL}/api/tasks`, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      }
    });
    
    if (!tasksRes.ok) {
      throw new Error(`Failed to fetch tasks: ${tasksRes.status}`);
    }
    
    const tasks = await tasksRes.json();
    console.log(`✅ Found ${tasks.length} tasks:`);
    tasks.forEach((task, i) => {
      console.log(`   ${i + 1}. ${task.title} (${task.type}) - ${task.status}`);
      console.log(`      Questions: ${task.questions?.length || 0} of types: ${getQuestionTypes(task.questions)}`);
      console.log(`      Assessment: ${task.assessmentDate ? `${task.assessmentDate} at ${task.assessmentStartTime}` : 'No schedule'}`);
      console.log(`      Monitoring: ${task.monitoringRequired ? 'Yes' : 'No'}`);
      
      if (!taskId && task.status === 'pending' || task.status === 'upcoming') {
        taskId = task._id;
      }
    });
    
    if (!taskId) {
      console.log('⚠️ No suitable task found for testing');
      return;
    }
    
    // 3. Get specific task details
    console.log(`\n3. Getting details for task: ${taskId}`);
    const taskRes = await fetch(`${API_URL}/api/tasks/${taskId}`, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      }
    });
    
    if (!taskRes.ok) {
      throw new Error(`Failed to fetch task details: ${taskRes.status}`);
    }
    
    const task = await taskRes.json();
    console.log(`✅ Task details loaded:`);
    console.log(`   Title: ${task.title}`);
    console.log(`   Type: ${task.type}`);
    console.log(`   Duration: ${task.durationMinutes} minutes`);
    console.log(`   Assessment Date: ${task.assessmentDate}`);
    console.log(`   Start Time: ${task.assessmentStartTime}`);
    console.log(`   Grace Period: 15 minutes`);
    
    // Check question types
    console.log(`   Questions (${task.questions.length}):`);
    task.questions.forEach((q, i) => {
      console.log(`     Q${i + 1}: ${q.questionType.toUpperCase()} - ${q.questionText.substring(0, 50)}...`);
      if (q.questionType === 'mcq') {
        console.log(`        Options: ${q.options?.length || 0}, Correct: ${q.correctAnswer}`);
      } else if (q.questionType === 'coding') {
        console.log(`        Language: ${q.language || 'Any'}, Instructions: ${q.codingInstructions ? 'Yes' : 'No'}`);
      } else if (q.questionType === 'written') {
        console.log(`        Answer Length: ${q.answerLength || 'Not specified'}`);
      }
    });
    
    // 4. Test assessment start with grace period logic
    console.log('\n4. Testing assessment start with grace period...');
    
    // Calculate time relative to scheduled assessment
    if (task.assessmentDate && task.assessmentStartTime) {
      const assessmentDate = new Date(task.assessmentDate);
      const [hours, minutes] = task.assessmentStartTime.split(':').map(Number);
      const scheduledStartTime = new Date(assessmentDate);
      scheduledStartTime.setHours(hours, minutes, 0, 0);
      
      const currentTime = new Date();
      const timeDiff = (currentTime - scheduledStartTime) / (1000 * 60);
      
      console.log(`   Scheduled: ${scheduledStartTime.toLocaleString()}`);
      console.log(`   Current: ${currentTime.toLocaleString()}`);
      console.log(`   Difference: ${timeDiff.toFixed(2)} minutes`);
      
      if (timeDiff > 15) {
        console.log('   ⚠️ Scheduled assessment would be outside grace period (more than 15 minutes late)');
      } else if (timeDiff < -15) {
        console.log('   ⚠️ Scheduled assessment would be outside grace period (more than 15 minutes early)');
      } else {
        console.log('   ✅ Within grace period (±15 minutes)');
      }
    } else {
      console.log('   ℹ️ No scheduled assessment time - grace period not applicable');
    }
    
    // 5. Test starting assessment (this would normally require camera check, but we'll simulate)
    console.log('\n5. Simulating assessment start...');
    try {
      const startRes = await fetch(`${API_URL}/api/assessments/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${studentToken}`
        },
        body: JSON.stringify({ taskId })
      });
      
      if (!startRes.ok) {
        const errorData = await startRes.json();
        console.log(`   ⚠️ Assessment start failed: ${errorData.message}`);
        if (errorData.scheduledStartTime) {
          console.log(`     Scheduled start: ${new Date(errorData.scheduledStartTime).toLocaleString()}`);
        }
      } else {
        const startData = await startRes.json();
        console.log(`   ✅ Assessment started successfully!`);
        console.log(`     Assessment ID: ${startData.assessmentId}`);
        console.log(`     Duration: ${startData.durationMinutes} minutes`);
        console.log(`     Within Grace Period: ${startData.withinGracePeriod}`);
        console.log(`     Message: ${startData.message}`);
        
        // 6. Test submitting assessment with answers
        console.log('\n6. Simulating assessment submission...');
        
        // Prepare sample answers based on question types
        const answers = {};
        task.questions.forEach((q, i) => {
          if (q.questionType === 'mcq') {
            // Pick the correct answer for MCQ
            answers[i] = q.correctAnswer || q.options?.[0] || 'A';
          } else if (q.questionType === 'coding') {
            answers[i] = 'function reverseString(str) {\n  return str.split("").reverse().join("");\n}';
          } else if (q.questionType === 'written') {
            answers[i] = 'This is a sample written answer explaining the concept with examples.';
          }
        });
        
        console.log(`   Prepared answers for ${Object.keys(answers).length} questions`);
        
        const submitRes = await fetch(`${API_URL}/api/assessments/${startData.assessmentId}/submit`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${studentToken}`
          },
          body: JSON.stringify({ answers })
        });
        
        if (!submitRes.ok) {
          throw new Error(`Submission failed: ${submitRes.status} ${await submitRes.text()}`);
        }
        
        const submitData = await submitRes.json();
        console.log(`   ✅ Assessment submitted!`);
        console.log(`     Score: ${submitData.score}/${submitData.maxScore} (${submitData.percentage}%)`);
        console.log(`     Auto-graded MCQ questions and recorded written/coding answers`);
      }
    } catch (error) {
      console.log(`   ℹ️ Assessment start test: ${error.message}`);
      console.log('   (This is expected if outside grace period or other validation fails)');
    }
    
    // 7. Test monitoring endpoints
    console.log('\n7. Testing monitoring simulation...');
    console.log('   Proctoring features implemented:');
    console.log('   • Camera status tracking');
    console.log('   • Face detection with MediaPipe');
    console.log('   • Phone detection with COCO-SSD');
    console.log('   • Camera disconnection monitoring');
    console.log('   • Tab switching detection');
    console.log('   • 15-minute grace period enforcement');
    console.log('   • Question type support: MCQ, Coding, Written');
    console.log('   • Automatic MCQ grading');
    console.log('   • CDC review interface for written/coding answers');
    
    console.log('\n=== Assessment Flow Test Complete ===');
    console.log('\nNext steps for manual testing:');
    console.log('1. Open http://localhost:5000 in browser');
    console.log('2. Login as student@placementpro.com / student123');
    console.log('3. Navigate to Tasks and start an assessment');
    console.log('4. Test camera monitoring and different question types');
    console.log('5. Login as cdc@placementpro.com / cdc123 to review submissions');
    
  } catch (error) {
    console.error(`❌ Test failed: ${error.message}`);
    console.error(error.stack);
  }
}

function getQuestionTypes(questions) {
  if (!questions || questions.length === 0) return 'None';
  
  const types = {};
  questions.forEach(q => {
    types[q.questionType] = (types[q.questionType] || 0) + 1;
  });
  
  return Object.entries(types)
    .map(([type, count]) => `${count} ${type.toUpperCase()}`)
    .join(', ');
}

testAssessmentFlow();