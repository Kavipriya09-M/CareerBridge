// cdc-tasks.js - Enhanced task management for CDC with question creation

const API_URL = 'http://localhost:5000';

function getToken() {
  return localStorage.getItem('jwt');
}

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + getToken()
  };
}

// Load tasks for CDC
async function loadCDCTasks() {
  try {
    const res = await fetch(`${API_URL}/api/tasks`, {
      headers: authHeaders()
    });
    if (!res.ok) throw new Error('Failed to load tasks');
    const tasks = await res.json();
    renderCDCTasks(tasks);
  } catch (error) {
    console.error('Error loading tasks:', error);
    document.getElementById('cdcTasks').innerHTML = `
      <div class="empty-state">
        <span>⚠️</span>
        <p>Failed to load tasks. Please try again.</p>
      </div>
    `;
  }
}

function renderCDCTasks(tasks) {
  const container = document.getElementById('cdcTasks');
  if (!tasks || tasks.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span>📝</span>
        <p>No tasks created yet</p>
        <a href="cdc.html" class="btn btn-primary">+ Create First Task</a>
      </div>
    `;
    return;
  }

  let html = '';
  tasks.forEach(task => {
    const studentCount = task.assignedTo ? task.assignedTo.length : 0;
    const questionCount = task.questions ? task.questions.length : 0;
    const hasAssessment = task.assessmentDate && task.assessmentStartTime;
    
    html += `
      <div class="task-card">
        <div class="task-card-header">
          <span class="task-icon">${task.icon || '📝'}</span>
          <div>
            <h3>${task.title}</h3>
            <p class="task-meta">
              ${task.type} • ${task.duration || '30 Minutes'} • ${studentCount} student${studentCount !== 1 ? 's' : ''}
            </p>
          </div>
          <span class="task-status ${task.status}">${task.status}</span>
        </div>
        <div class="task-card-body">
          <div class="task-info-row">
            <div>
              <small>Target</small>
              <span>${task.targetYear || 'All Years'} • ${task.targetDepartment || 'All Depts'} • ${task.targetSection || 'All Sections'}</span>
            </div>
            <div>
              <small>Questions</small>
              <span>${questionCount} questions (${getQuestionTypeSummary(task.questions)})</span>
            </div>
            <div>
              <small>Deadline</small>
              <span>${task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No deadline'}</span>
            </div>
          </div>
          ${hasAssessment ? `
            <div class="assessment-info">
              <span>📅</span>
              <span><strong>Assessment:</strong> ${new Date(task.assessmentDate).toLocaleDateString()} at ${task.assessmentStartTime}</span>
            </div>
          ` : ''}
          <div class="task-actions">
            <button onclick="viewTaskDetails('${task._id}')" class="btn btn-outline">View Details</button>
            <button onclick="editTask('${task._id}')" class="btn btn-outline">Edit</button>
            ${task.status === 'active' ? `
              <button onclick="manageSubmissions('${task._id}')" class="btn btn-primary">View Submissions</button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

function getQuestionTypeSummary(questions) {
  if (!questions || questions.length === 0) return 'No questions';
  
  const counts = { mcq: 0, coding: 0, written: 0 };
  questions.forEach(q => {
    if (q.questionType && counts[q.questionType] !== undefined) {
      counts[q.questionType]++;
    }
  });
  
  const parts = [];
  if (counts.mcq > 0) parts.push(`${counts.mcq} MCQ`);
  if (counts.coding > 0) parts.push(`${counts.coding} Coding`);
  if (counts.written > 0) parts.push(`${counts.written} Written`);
  
  return parts.length > 0 ? parts.join(', ') : 'Mixed';
}

// Enhanced task creation with question management
async function createTask(event) {
  event.preventDefault();
  
  const form = event.target;
  const formData = new FormData(form);
  const questions = window.currentQuestions || [];
  
  // Collect question data
  const questionElements = document.querySelectorAll('.question-form');
  questions.length = 0; // Clear existing
  
  questionElements.forEach((formEl, index) => {
    const qData = {
      questionText: formEl.querySelector('.question-text').value,
      questionType: formEl.querySelector('.question-type').value,
      maxScore: parseInt(formEl.querySelector('.question-score').value) || 1
    };
    
    if (qData.questionType === 'mcq') {
      const options = [];
      formEl.querySelectorAll('.option-input').forEach(input => {
        if (input.value.trim()) options.push(input.value.trim());
      });
      qData.options = options;
      qData.correctAnswer = formEl.querySelector('.correct-answer').value;
    }
    
    questions.push(qData);
  });
  
  // Prepare task data
  const taskData = {
    title: formData.get('title'),
    type: formData.get('type'),
    targetYear: formData.get('year'),
    targetDepartment: formData.get('department'),
    targetSection: formData.get('section'),
    deadline: formData.get('deadline'),
    duration: formData.get('duration'),
    durationMinutes: parseInt(formData.get('duration').split(' ')[0]) || 30,
    questions: questions,
    monitoringRequired: true
  };
  
  // Add assessment-specific fields if provided
  const assessmentDate = formData.get('assessmentDate');
  const assessmentStartTime = formData.get('assessmentStartTime');
  const assessmentEndTime = formData.get('assessmentEndTime');
  
  if (assessmentDate && assessmentStartTime) {
    taskData.assessmentDate = assessmentDate;
    taskData.assessmentStartTime = assessmentStartTime;
    taskData.assessmentEndTime = assessmentEndTime;
  }
  
  try {
    const res = await fetch(`${API_URL}/api/tasks`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(taskData)
    });
    
    if (!res.ok) throw new Error('Failed to create task');
    
    alert('Task created successfully!');
    form.reset();
    window.currentQuestions = [];
    renderQuestionList();
    window.location.href = 'cdc-tasks.html';
  } catch (error) {
    console.error('Error creating task:', error);
    alert('Failed to create task. Please try again.');
  }
}

// Question management
function initQuestionManagement() {
  window.currentQuestions = window.currentQuestions || [];
  renderQuestionList();
}

function addQuestion(type = 'mcq') {
  const questions = window.currentQuestions || [];
  const newQuestion = {
    questionText: '',
    questionType: type,
    maxScore: 1
  };
  
  if (type === 'mcq') {
    newQuestion.options = ['Option A', 'Option B', 'Option C', 'Option D'];
    newQuestion.correctAnswer = 'Option A';
  }
  
  questions.push(newQuestion);
  renderQuestionList();
}

function removeQuestion(index) {
  const questions = window.currentQuestions || [];
  if (index >= 0 && index < questions.length) {
    questions.splice(index, 1);
    renderQuestionList();
  }
}

function renderQuestionList() {
  const container = document.getElementById('questionsContainer');
  if (!container) return;
  
  const questions = window.currentQuestions || [];
  
  if (questions.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span>❓</span>
        <p>No questions added yet</p>
        <p><small>Add questions using the buttons below</small></p>
      </div>
    `;
    return;
  }
  
  let html = `<div class="question-list-header">
    <h3>Questions (${questions.length})</h3>
    <small>Drag to reorder • Click to edit</small>
  </div>`;
  
  questions.forEach((q, index) => {
    const questionNumber = index + 1;
    html += `
      <div class="question-form" data-index="${index}">
        <div class="question-form-header">
          <div>
            <strong>Q${questionNumber}</strong>
            <span class="question-type-badge ${q.questionType}">${q.questionType.toUpperCase()}</span>
            <span class="question-score-badge">${q.maxScore || 1} mark${(q.maxScore || 1) > 1 ? 's' : ''}</span>
          </div>
          <button type="button" onclick="removeQuestion(${index})" class="btn-icon">🗑️</button>
        </div>
        
        <div class="form-group">
          <label>Question Text</label>
          <input type="text" class="question-text" value="${q.questionText || ''}" 
                 placeholder="Enter the question text..." required>
        </div>
        
        <div class="form-row">
          <div class="form-group">
            <label>Question Type</label>
            <select class="question-type" onchange="updateQuestionType(${index}, this.value)">
              <option value="mcq" ${q.questionType === 'mcq' ? 'selected' : ''}>Multiple Choice (MCQ)</option>
              <option value="coding" ${q.questionType === 'coding' ? 'selected' : ''}>Coding Challenge</option>
              <option value="written" ${q.questionType === 'written' ? 'selected' : ''}>Written Answer</option>
            </select>
          </div>
          <div class="form-group">
            <label>Max Score</label>
            <input type="number" class="question-score" min="1" max="10" 
                   value="${q.maxScore || 1}">
          </div>
        </div>
        
        ${renderQuestionTypeFields(q, index)}
      </div>
    `;
  });
  
  container.innerHTML = html;
}

function renderQuestionTypeFields(question, index) {
  switch (question.questionType) {
    case 'mcq':
      return `
        <div class="mcq-fields">
          <label>Options</label>
          <div class="options-grid">
            ${(question.options || ['', '', '', '']).map((opt, optIndex) => `
              <div class="option-row">
                <span class="option-letter">${String.fromCharCode(65 + optIndex)}</span>
                <input type="text" class="option-input" value="${opt}" 
                       placeholder="Option ${String.fromCharCode(65 + optIndex)}...">
              </div>
            `).join('')}
          </div>
          <div class="form-group">
            <label>Correct Answer</label>
            <select class="correct-answer">
              ${(question.options || ['Option A', 'Option B', 'Option C', 'Option D']).map((opt, optIndex) => `
                <option value="${opt}" ${question.correctAnswer === opt ? 'selected' : ''}>
                  ${String.fromCharCode(65 + optIndex)}: ${opt}
                </option>
              `).join('')}
            </select>
          </div>
        </div>
      `;
      
    case 'coding':
      return `
        <div class="form-group">
          <label>Coding Instructions (Optional)</label>
          <textarea class="coding-instructions" placeholder="Describe the coding challenge, input format, expected output, etc..." rows="3">${question.codingInstructions || ''}</textarea>
        </div>
        <div class="form-group">
          <label>Language Preference (Optional)</label>
          <select class="coding-language">
            <option value="">Any Language</option>
            <option value="javascript" ${question.language === 'javascript' ? 'selected' : ''}>JavaScript</option>
            <option value="python" ${question.language === 'python' ? 'selected' : ''}>Python</option>
            <option value="java" ${question.language === 'java' ? 'selected' : ''}>Java</option>
            <option value="cpp" ${question.language === 'cpp' ? 'selected' : ''}>C++</option>
          </select>
        </div>
      `;
      
    case 'written':
      return `
        <div class="form-group">
          <label>Expected Answer Length (Optional)</label>
          <select class="answer-length">
            <option value="short" ${question.answerLength === 'short' ? 'selected' : ''}>Short Answer (1-2 paragraphs)</option>
            <option value="medium" ${question.answerLength === 'medium' ? 'selected' : ''}>Medium Answer (3-5 paragraphs)</option>
            <option value="long" ${question.answerLength === 'long' ? 'selected' : ''}>Long Answer (Essay)</option>
          </select>
        </div>
      `;
      
    default:
      return '';
  }
}

function updateQuestionType(index, newType) {
  const questions = window.currentQuestions || [];
  if (index >= 0 && index < questions.length) {
    const question = questions[index];
    question.questionType = newType;
    
    // Initialize default fields for new type
    if (newType === 'mcq') {
      question.options = question.options || ['Option A', 'Option B', 'Option C', 'Option D'];
      question.correctAnswer = question.correctAnswer || 'Option A';
    } else if (newType === 'coding') {
      question.codingInstructions = question.codingInstructions || '';
      question.language = question.language || '';
    } else if (newType === 'written') {
      question.answerLength = question.answerLength || 'medium';
    }
    
    renderQuestionList();
  }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
  if (document.getElementById('cdcTasks')) {
    loadCDCTasks();
  }
  
  if (document.getElementById('questionsContainer')) {
    initQuestionManagement();
  }
});

// Utility functions
function viewTaskDetails(taskId) {
  window.location.href = `cdc-tasks-detail.html?id=${taskId}`;
}

function editTask(taskId) {
  window.location.href = `cdc-tasks-edit.html?id=${taskId}`;
}

function manageSubmissions(taskId) {
  window.location.href = `cdc-submissions.html?task=${taskId}`;
}