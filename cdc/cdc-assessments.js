// CDC Assessment Management JavaScript

let currentAssessments = [];
let currentRounds = [];
let questionBank = [];

// Tab switching
function switchTab(tabName) {
    // Update tab styles
    document.querySelectorAll('.assessment-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    // Activate selected tab
    document.querySelector(`[onclick="switchTab('${tabName}')"]`).classList.add('active');
    document.getElementById(`${tabName}Tab`).classList.add('active');
    
    // Load data for the tab
    switch(tabName) {
        case 'manage':
            loadAssessments();
            break;
        case 'rounds':
            loadRounds();
            break;
        case 'reports':
            loadReports();
            break;
    }
}

// Load assessments from backend
async function loadAssessments() {
    try {
        const token = localStorage.getItem('jwt');
        if (!token) return;
        
        const response = await fetch('http://localhost:5000/api/assessments/cdc/all', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const assessments = await response.json();
            currentAssessments = assessments;
            renderAssessments(assessments);
        }
    } catch (error) {
        console.error('Failed to load assessments:', error);
        renderAssessments([]);
    }
}

// Render assessments list
function renderAssessments(assessments) {
    const container = document.getElementById('assessmentsList');
    if (!container) return;
    
    if (!assessments || assessments.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div style="font-size: 48px; margin-bottom: 15px;">📝</div>
                <h3 style="margin-bottom: 10px;">No Assessments Found</h3>
                <p style="color: #647c70; margin-bottom: 20px;">Create your first assessment to get started.</p>
                <button class="btn btn-primary" onclick="switchTab('create')">Create Assessment</button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = assessments.map(assessment => {
        const statusClass = `status-${assessment.status || 'draft'}`;
        const statusText = (assessment.status || 'draft').charAt(0).toUpperCase() + (assessment.status || 'draft').slice(1);
        
        const student = assessment.student || {};
        const task = assessment.task || {};
        
        return `
            <div class="assessment-card">
                <div class="assessment-header">
                    <div>
                        <h3 style="margin-bottom: 5px;">${task.title || 'Assessment'}</h3>
                        <div class="assessment-meta">
                            <span class="meta-item">${task.type || 'Assessment'}</span>
                            <span class="meta-item">${assessment.durationMinutes || 30} min</span>
                            <span class="meta-item">${new Date(assessment.createdAt).toLocaleDateString()}</span>
                            <span class="meta-item">${student.department || 'All'}</span>
                        </div>
                    </div>
                    <div class="assessment-status ${statusClass}">${statusText}</div>
                </div>
                <div style="margin-top: 10px;">
                    <p style="color: #647c70; font-size: 14px;">${task.description || 'No description provided'}</p>
                </div>
                <div class="assessment-actions">
                    <button class="btn btn-outline" onclick="viewAssessment('${assessment._id}')">View</button>
                    <button class="btn btn-outline" onclick="editAssessment('${assessment._id}')">Edit</button>
                    <button class="btn btn-outline" onclick="duplicateAssessment('${assessment._id}')">Duplicate</button>
                    ${assessment.status !== 'completed' ? 
                        `<button class="btn btn-primary" onclick="publishAssessment('${assessment._id}')">Publish</button>` : 
                        `<button class="btn btn-outline" onclick="viewResults('${assessment._id}')">Results</button>`
                    }
                </div>
            </div>
        `;
    }).join('');
}

// Filter assessments
function filterAssessments() {
    const statusFilter = document.getElementById('statusFilter').value;
    const categoryFilter = document.getElementById('categoryFilter').value;
    
    let filtered = currentAssessments;
    
    if (statusFilter !== 'all') {
        filtered = filtered.filter(a => (a.status || 'draft') === statusFilter);
    }
    
    if (categoryFilter !== 'all') {
        filtered = filtered.filter(a => {
            const task = a.task || {};
            return task.type && task.type.toLowerCase().includes(categoryFilter);
        });
    }
    
    renderAssessments(filtered);
}

// Create new assessment
async function createAssessment(event) {
    event.preventDefault();
    
    const form = document.getElementById('assessmentForm');
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());
    
    // Process multi-select values
    data.eligibleDepartment = Array.from(formData.getAll('eligibleDepartment'));
    data.eligibleYear = Array.from(formData.getAll('eligibleYear'));
    data.eligibleSection = Array.from(formData.getAll('eligibleSection'));
    
    // Add additional fields
    data.assessmentStatus = 'draft';
    data.createdBy = 'cdc';
    data.questions = getSelectedQuestions();
    
    try {
        const token = localStorage.getItem('jwt');
        const response = await fetch('http://localhost:5000/api/assessments/create', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            const result = await response.json();
            alert('Assessment created successfully!');
            switchTab('manage');
            loadAssessments();
        } else {
            const error = await response.json();
            alert(`Error: ${error.message || 'Failed to create assessment'}`);
        }
    } catch (error) {
        console.error('Failed to create assessment:', error);
        alert('Failed to create assessment. Please try again.');
    }
}

// Save as draft
function saveAsDraft() {
    const form = document.getElementById('assessmentForm');
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());
    
    // Here you would save to localStorage or make API call
    localStorage.setItem('assessmentDraft', JSON.stringify(data));
    alert('Assessment saved as draft.');
}

// Load question bank
async function loadQuestionBank() {
    try {
        const token = localStorage.getItem('jwt');
        const response = await fetch('http://localhost:5000/api/questions', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            questionBank = await response.json();
            renderQuestionBank();
        }
    } catch (error) {
        console.error('Failed to load question bank:', error);
        // For demo, use sample questions
        questionBank = getSampleQuestions();
        renderQuestionBank();
    }
}

function getSampleQuestions() {
    return [
        {
            id: 1,
            type: 'mcq',
            text: 'What is the time complexity of binary search?',
            options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
            correctAnswer: 'O(log n)',
            marks: 1,
            topic: 'Algorithms',
            difficulty: 'medium'
        },
        {
            id: 2,
            type: 'coding',
            text: 'Write a function to reverse a string.',
            language: 'javascript',
            testCases: [
                { input: '"hello"', output: '"olleh"' },
                { input: '"world"', output: '"dlrow"' }
            ],
            marks: 10,
            topic: 'Strings',
            difficulty: 'easy'
        },
        {
            id: 3,
            type: 'mcq',
            text: 'What does SQL stand for?',
            options: ['Structured Query Language', 'Simple Query Language', 'Standard Query Language', 'System Query Language'],
            correctAnswer: 'Structured Query Language',
            marks: 1,
            topic: 'Database',
            difficulty: 'easy'
        },
        {
            id: 4,
            type: 'written',
            text: 'Explain the difference between TCP and UDP protocols.',
            marks: 5,
            topic: 'Networking',
            difficulty: 'medium'
        },
        {
            id: 5,
            type: 'coding',
            text: 'Implement a function to find the factorial of a number.',
            language: 'python',
            testCases: [
                { input: '5', output: '120' },
                { input: '0', output: '1' }
            ],
            marks: 15,
            topic: 'Recursion',
            difficulty: 'medium'
        }
    ];
}

function renderQuestionBank() {
    const container = document.getElementById('questionSelection');
    if (!container) return;
    
    container.innerHTML = `
        <div style="margin-bottom: 20px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                <h4>Question Bank (${questionBank.length} questions)</h4>
                <div style="display: flex; gap: 10px;">
                    <input type="text" id="questionSearch" placeholder="Search questions..." style="padding: 8px; border: 1px solid #dfebe4; border-radius: 5px;" oninput="filterQuestions()">
                    <select id="topicFilter" onchange="filterQuestions()" style="padding: 8px; border: 1px solid #dfebe4; border-radius: 5px;">
                        <option value="">All Topics</option>
                        <option value="Algorithms">Algorithms</option>
                        <option value="Database">Database</option>
                        <option value="Networking">Networking</option>
                        <option value="Strings">Strings</option>
                        <option value="Recursion">Recursion</option>
                    </select>
                </div>
            </div>
            <div id="questionBankList" style="max-height: 400px; overflow-y: auto;">
                ${questionBank.map((q, index) => `
                    <div class="question-preview" data-index="${index}">
                        <div class="question-preview-header">
                            <div>
                                <strong>Q${index + 1}: ${q.text.substring(0, 80)}${q.text.length > 80 ? '...' : ''}</strong>
                                <div style="display: flex; gap: 8px; margin-top: 5px;">
                                    <span class="question-type-badge badge-${q.type}">${q.type.toUpperCase()}</span>
                                    <span class="meta-item">${q.topic}</span>
                                    <span class="meta-item">${q.difficulty}</span>
                                    <span class="meta-item">${q.marks} marks</span>
                                </div>
                            </div>
                            <div>
                                <input type="checkbox" id="q${q.id}" onchange="toggleQuestionSelection(${q.id})">
                            </div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

function filterQuestions() {
    const searchTerm = document.getElementById('questionSearch').value.toLowerCase();
    const topicFilter = document.getElementById('topicFilter').value;
    
    const filtered = questionBank.filter(q => {
        const matchesSearch = q.text.toLowerCase().includes(searchTerm) || 
                             q.topic.toLowerCase().includes(searchTerm);
        const matchesTopic = !topicFilter || q.topic === topicFilter;
        return matchesSearch && matchesTopic;
    });
    
    const container = document.getElementById('questionBankList');
    if (container) {
        container.innerHTML = filtered.map((q, index) => `
            <div class="question-preview" data-index="${index}">
                <div class="question-preview-header">
                    <div>
                        <strong>Q${index + 1}: ${q.text.substring(0, 80)}${q.text.length > 80 ? '...' : ''}</strong>
                        <div style="display: flex; gap: 8px; margin-top: 5px;">
                            <span class="question-type-badge badge-${q.type}">${q.type.toUpperCase()}</span>
                            <span class="meta-item">${q.topic}</span>
                            <span class="meta-item">${q.difficulty}</span>
                            <span class="meta-item">${q.marks} marks</span>
                        </div>
                    </div>
                    <div>
                        <input type="checkbox" id="q${q.id}" onchange="toggleQuestionSelection(${q.id})">
                    </div>
                </div>
            </div>
        `).join('');
    }
}

let selectedQuestions = new Set();

function toggleQuestionSelection(questionId) {
    if (selectedQuestions.has(questionId)) {
        selectedQuestions.delete(questionId);
    } else {
        selectedQuestions.add(questionId);
    }
    updateSelectedQuestionsCount();
}

function getSelectedQuestions() {
    return questionBank.filter(q => selectedQuestions.has(q.id));
}

function updateSelectedQuestionsCount() {
    const countElement = document.querySelector('[data-questions-count]');
    if (countElement) {
        countElement.textContent = selectedQuestions.size;
    }
}

// Round Management
function loadRounds() {
    // For demo, create sample rounds with enhanced structure
    currentRounds = [
        {
            id: 1,
            name: 'Round 1 - Aptitude Assessment',
            number: 1,
            description: 'Quantitative aptitude, logical reasoning and verbal ability tests to evaluate basic problem-solving skills',
            type: 'aptitude',
            duration: 30,
            questions: 20,
            difficulty: 'medium',
            passingPercent: 40,
            minScore: 0,
            requiredSkills: 'Basic Math, Logical Thinking, English Comprehension',
            instructions: '1. Answer all questions within the time limit.\n2. Use only the provided calculator.\n3. No external resources allowed.\n4. Each question carries equal marks.',
            assessments: ['Aptitude Test - Basic', 'Logical Reasoning Test'],
            createdAt: '2026-10-15T10:00:00Z'
        },
        {
            id: 2,
            name: 'Round 2 - Coding Challenge',
            number: 2,
            description: 'Programming problems and algorithm implementation to test coding skills and problem-solving approach',
            type: 'coding',
            duration: 60,
            questions: 5,
            difficulty: 'hard',
            passingPercent: 50,
            minScore: 30,
            requiredSkills: 'Algorithms, Data Structures, Programming Logic',
            instructions: '1. Solve coding problems in any language.\n2. Test cases will be evaluated automatically.\n3. Code must compile and run.\n4. Efficiency and correctness both matter.',
            assessments: ['Coding Challenge - Arrays', 'Algorithm Implementation'],
            createdAt: '2026-10-20T14:00:00Z'
        },
        {
            id: 3,
            name: 'Round 3 - Technical Evaluation',
            number: 3,
            description: 'Technical knowledge assessment covering computer science fundamentals and problem-solving',
            type: 'technical',
            duration: 45,
            questions: 15,
            difficulty: 'medium',
            passingPercent: 45,
            minScore: 0,
            requiredSkills: 'DBMS, OS, Computer Networks, OOP',
            instructions: '1. Answer technical questions based on computer science fundamentals.\n2. Some questions may have multiple correct answers.\n3. Diagrams can be drawn on paper and uploaded.',
            assessments: ['Technical Quiz - DBMS', 'System Design'],
            createdAt: '2026-10-25T11:00:00Z'
        },
        {
            id: 4,
            name: 'Final Round - Google Interview Simulation',
            number: 4,
            description: 'Technical and HR interview simulation with Google-specific questions and case studies',
            type: 'interview',
            duration: 90,
            questions: 10,
            difficulty: 'expert',
            passingPercent: 60,
            minScore: 50,
            requiredSkills: 'Problem Solving, System Design, Communication',
            instructions: '1. This is a simulated interview round.\n2. Answer both technical and behavioral questions.\n3. Think aloud while solving problems.\n4. Camera must be on throughout.',
            companyName: 'Google',
            jobRole: 'Software Engineer',
            companyTopics: 'Search Algorithms, System Design, Google Cloud',
            assessments: ['Mock Interview', 'Case Study Analysis'],
            createdAt: '2026-10-30T09:00:00Z'
        },
        {
            id: 5,
            name: 'Amazon AWS Technical Round',
            number: 3,
            description: 'Amazon-specific technical round focusing on AWS services and distributed systems',
            type: 'technical',
            duration: 75,
            questions: 12,
            difficulty: 'hard',
            passingPercent: 55,
            minScore: 40,
            requiredSkills: 'AWS, Distributed Systems, Scalability',
            instructions: '1. Focus on AWS services and best practices.\n2. Design scalable systems.\n3. Consider cost optimization.\n4. Explain trade-offs in your designs.',
            companyName: 'Amazon',
            jobRole: 'Cloud Solutions Architect',
            companyTopics: 'AWS Services, Distributed Systems, Cost Optimization',
            assessments: ['AWS Technical Assessment', 'System Design - E-commerce'],
            createdAt: '2026-11-05T13:00:00Z'
        }
    ];
    
    renderRounds();
}

function renderRounds() {
    const container = document.getElementById('roundsList');
    if (!container) return;
    
    container.innerHTML = currentRounds.map(round => `
        <div class="round-management">
            <div class="round-header">
                <div>
                    <h3 style="margin-bottom: 5px;">${round.name}</h3>
                    <p style="color: #647c70; font-size: 14px;">${round.description}</p>
                    <div style="display: flex; gap: 10px; margin-top: 8px;">
                        <span class="meta-item">${round.duration} min</span>
                        <span class="meta-item">${round.questions} questions</span>
                        <span class="meta-item">${round.difficulty}</span>
                    </div>
                </div>
                <div>
                    <button class="btn btn-outline" onclick="editRound(${round.id})">Edit</button>
                    <button class="btn btn-outline" onclick="deleteRound(${round.id})">Delete</button>
                </div>
            </div>
            <div class="round-questions">
                <strong>Linked Assessments:</strong>
                <div class="question-list">
                    ${round.assessments.map(assessment => `
                        <span class="question-chip">${assessment}</span>
                    `).join('')}
                </div>
            </div>
        </div>
    `).join('');
}

function createNewRound() {
    // Reset modal for new round
    document.getElementById('roundModalTitle').textContent = 'Create New Round';
    document.getElementById('saveRoundBtn').textContent = 'Create Round';
    document.getElementById('saveRoundBtn').onclick = () => saveRoundConfig(true);
    
    // Clear form
    document.getElementById('roundName').value = '';
    document.getElementById('roundNumber').value = '1';
    document.getElementById('roundDescription').value = '';
    document.getElementById('roundType').value = 'aptitude';
    document.getElementById('roundDuration').value = '30';
    document.getElementById('roundDifficulty').value = 'medium';
    document.getElementById('roundPassingPercent').value = '40';
    document.getElementById('minScore').value = '0';
    document.getElementById('timeLimit').value = '';
    document.getElementById('requiredSkills').value = '';
    document.getElementById('roundInstructions').value = '1. Read all questions carefully.\n2. Keep camera on throughout the round.\n3. No external resources allowed.\n4. Submit before time expires.';
    document.getElementById('companyName').value = '';
    document.getElementById('jobRole').value = '';
    document.getElementById('companyTopics').value = '';
    
    // Load available assessments
    loadAssessmentsForRound();
    
    // Show modal
    document.getElementById('roundConfigModal').style.display = 'flex';
}

function editRound(roundId) {
    const round = currentRounds.find(r => r.id === roundId);
    if (!round) return;
    
    // Set modal for editing
    document.getElementById('roundModalTitle').textContent = 'Edit Round';
    document.getElementById('saveRoundBtn').textContent = 'Update Round';
    document.getElementById('saveRoundBtn').onclick = () => saveRoundConfig(false, roundId);
    
    // Fill form with round data
    document.getElementById('roundName').value = round.name || '';
    document.getElementById('roundNumber').value = round.number || '1';
    document.getElementById('roundDescription').value = round.description || '';
    document.getElementById('roundType').value = round.type || 'aptitude';
    document.getElementById('roundDuration').value = round.duration || 30;
    document.getElementById('roundDifficulty').value = round.difficulty || 'medium';
    document.getElementById('roundPassingPercent').value = round.passingPercent || 40;
    document.getElementById('minScore').value = round.minScore || 0;
    document.getElementById('timeLimit').value = round.timeLimit || '';
    document.getElementById('requiredSkills').value = round.requiredSkills || '';
    document.getElementById('roundInstructions').value = round.instructions || '1. Read all questions carefully.\n2. Keep camera on throughout the round.\n3. No external resources allowed.\n4. Submit before time expires.';
    document.getElementById('companyName').value = round.companyName || '';
    document.getElementById('jobRole').value = round.jobRole || '';
    document.getElementById('companyTopics').value = round.companyTopics || '';
    
    // Load assessments
    loadAssessmentsForRound(round.assessments || []);
    
    // Show modal
    document.getElementById('roundConfigModal').style.display = 'flex';
}

function editRound(roundId) {
    const round = currentRounds.find(r => r.id === roundId);
    if (!round) return;
    
    const newName = prompt('Enter new round name:', round.name);
    if (newName) round.name = newName;
    
    const newDescription = prompt('Enter new description:', round.description);
    if (newDescription !== null) round.description = newDescription;
    
    const newDuration = prompt('Enter new duration:', round.duration);
    if (newDuration) round.duration = parseInt(newDuration);
    
    renderRounds();
}

function deleteRound(roundId) {
    if (confirm('Are you sure you want to delete this round?')) {
        currentRounds = currentRounds.filter(r => r.id !== roundId);
        renderRounds();
    }
}

// Round Configuration Functions
function loadAssessmentsForRound(selectedAssessments = []) {
    const container = document.getElementById('roundAssessmentsList');
    if (!container) return;
    
    // In production, this would load assessments from backend
    const availableAssessments = [
        { id: 1, name: 'Aptitude Test - Basic', type: 'aptitude', duration: 30 },
        { id: 2, name: 'Logical Reasoning Test', type: 'aptitude', duration: 25 },
        { id: 3, name: 'Coding Challenge - Arrays', type: 'coding', duration: 60 },
        { id: 4, name: 'Algorithm Implementation', type: 'coding', duration: 45 },
        { id: 5, name: 'Technical Quiz - DBMS', type: 'technical', duration: 30 },
        { id: 6, name: 'System Design', type: 'technical', duration: 90 },
        { id: 7, name: 'Mock Interview', type: 'interview', duration: 60 },
        { id: 8, name: 'Case Study Analysis', type: 'case_study', duration: 45 }
    ];
    
    container.innerHTML = availableAssessments.map(assessment => {
        const isSelected = selectedAssessments.includes(assessment.name);
        return `
            <div class="student-checkbox">
                <input type="checkbox" id="assess_${assessment.id}" ${isSelected ? 'checked' : ''}>
                <label for="assess_${assessment.id}" style="flex: 1;">
                    <strong>${assessment.name}</strong>
                    <div style="display: flex; gap: 10px; margin-top: 2px;">
                        <span style="font-size: 11px; color: #647c70;">${assessment.type}</span>
                        <span style="font-size: 11px; color: #647c70;">${assessment.duration} min</span>
                    </div>
                </label>
            </div>
        `;
    }).join('');
}

function addAssessmentToRound() {
    const assessmentName = prompt('Enter assessment name:');
    if (!assessmentName) return;
    
    const assessmentType = prompt('Enter assessment type (aptitude/coding/technical):');
    const assessmentDuration = prompt('Enter duration in minutes:');
    
    const container = document.getElementById('roundAssessmentsList');
    const newId = Date.now();
    
    const assessmentDiv = document.createElement('div');
    assessmentDiv.className = 'student-checkbox';
    assessmentDiv.innerHTML = `
        <input type="checkbox" id="assess_${newId}" checked>
        <label for="assess_${newId}" style="flex: 1;">
            <strong>${assessmentName}</strong>
            <div style="display: flex; gap: 10px; margin-top: 2px;">
                <span style="font-size: 11px; color: #647c70;">${assessmentType || 'custom'}</span>
                <span style="font-size: 11px; color: #647c70;">${assessmentDuration || '30'} min</span>
            </div>
        </label>
    `;
    
    container.appendChild(assessmentDiv);
}

function getSelectedAssessments() {
    const checkboxes = document.querySelectorAll('#roundAssessmentsList input[type="checkbox"]:checked');
    const assessments = [];
    
    checkboxes.forEach(checkbox => {
        const label = checkbox.nextElementSibling;
        if (label) {
            const name = label.querySelector('strong').textContent;
            assessments.push(name);
        }
    });
    
    return assessments;
}

function saveRoundConfig(isNew = true, roundId = null) {
    // Validate form
    const roundName = document.getElementById('roundName').value;
    if (!roundName) {
        alert('Please enter a round name.');
        return;
    }
    
    // Get form data
    const roundData = {
        name: roundName,
        number: parseInt(document.getElementById('roundNumber').value),
        description: document.getElementById('roundDescription').value,
        type: document.getElementById('roundType').value,
        duration: parseInt(document.getElementById('roundDuration').value),
        difficulty: document.getElementById('roundDifficulty').value,
        passingPercent: parseInt(document.getElementById('roundPassingPercent').value),
        minScore: parseInt(document.getElementById('minScore').value) || 0,
        timeLimit: document.getElementById('timeLimit').value ? parseInt(document.getElementById('timeLimit').value) : null,
        requiredSkills: document.getElementById('requiredSkills').value,
        instructions: document.getElementById('roundInstructions').value,
        companyName: document.getElementById('companyName').value,
        jobRole: document.getElementById('jobRole').value,
        companyTopics: document.getElementById('companyTopics').value,
        assessments: getSelectedAssessments(),
        questions: getSelectedAssessments().length * 5, // Estimate based on assessments
        createdAt: new Date().toISOString()
    };
    
    if (isNew) {
        // Create new round
        const newRound = {
            id: currentRounds.length + 1,
            ...roundData
        };
        currentRounds.push(newRound);
        alert('Round created successfully!');
    } else {
        // Update existing round
        const roundIndex = currentRounds.findIndex(r => r.id === roundId);
        if (roundIndex !== -1) {
            currentRounds[roundIndex] = {
                ...currentRounds[roundIndex],
                ...roundData
            };
            alert('Round updated successfully!');
        }
    }
    
    closeRoundConfig();
    renderRounds();
}

function closeRoundConfig() {
    document.getElementById('roundConfigModal').style.display = 'none';
}

// Enhanced round rendering with more details
function renderRounds() {
    const container = document.getElementById('roundsList');
    if (!container) return;
    
    container.innerHTML = currentRounds.map(round => {
        const roundTypeIcons = {
            'aptitude': '🧠',
            'coding': '💻',
            'technical': '🎯',
            'interview': '🎤',
            'case_study': '📋',
            'group_discussion': '👥'
        };
        
        const icon = roundTypeIcons[round.type] || '📝';
        
        return `
            <div class="round-management">
                <div class="round-header">
                    <div>
                        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 5px;">
                            <span style="font-size: 20px;">${icon}</span>
                            <h3 style="margin: 0;">${round.name}</h3>
                            <span style="background: #e3ece7; color: #647c70; padding: 2px 8px; border-radius: 4px; font-size: 12px;">
                                Round ${round.number}
                            </span>
                        </div>
                        <p style="color: #647c70; font-size: 14px; margin-bottom: 10px;">${round.description}</p>
                        <div style="display: flex; gap: 10px; margin-top: 8px; flex-wrap: wrap;">
                            <span class="meta-item">${round.duration} min</span>
                            <span class="meta-item">${round.questions || 0} questions</span>
                            <span class="meta-item">${round.difficulty}</span>
                            <span class="meta-item">Pass: ${round.passingPercent || 40}%</span>
                            ${round.companyName ? `<span class="meta-item" style="background: #cce5ff;">${round.companyName}</span>` : ''}
                        </div>
                    </div>
                    <div style="display: flex; gap: 10px;">
                        <button class="btn btn-outline" onclick="editRound(${round.id})">Edit</button>
                        <button class="btn btn-outline" onclick="deleteRound(${round.id})">Delete</button>
                        <button class="btn btn-primary" onclick="viewRoundDetails(${round.id})">Details</button>
                    </div>
                </div>
                <div class="round-questions">
                    <strong>Linked Assessments (${round.assessments?.length || 0}):</strong>
                    <div class="question-list">
                        ${(round.assessments || []).map(assessment => `
                            <span class="question-chip">${assessment}</span>
                        `).join('')}
                        ${(!round.assessments || round.assessments.length === 0) ? '<span style="color: #647c70; font-style: italic;">No assessments linked</span>' : ''}
                    </div>
                </div>
                ${round.requiredSkills ? `
                    <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #e3ece7;">
                        <strong>Required Skills:</strong> ${round.requiredSkills}
                    </div>
                ` : ''}
            </div>
        `;
    }).join('');
}

function viewRoundDetails(roundId) {
    const round = currentRounds.find(r => r.id === roundId);
    if (!round) return;
    
    const detailsHtml = `
        <div style="padding: 20px;">
            <div style="text-align: center; margin-bottom: 20px;">
                <div style="font-size: 48px; margin-bottom: 10px;">📋</div>
                <h2 style="color: #0d8b55;">${round.name}</h2>
                <div style="color: #647c70;">Round ${round.number} • ${round.type.charAt(0).toUpperCase() + round.type.slice(1)}</div>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 15px; margin-bottom: 20px;">
                <div style="background: #f5f9f7; padding: 15px; border-radius: 8px;">
                    <div style="font-size: 12px; color: #647c70; margin-bottom: 5px;">Duration</div>
                    <div style="font-size: 18px; font-weight: bold;">${round.duration} minutes</div>
                </div>
                <div style="background: #f5f9f7; padding: 15px; border-radius: 8px;">
                    <div style="font-size: 12px; color: #647c70; margin-bottom: 5px;">Difficulty</div>
                    <div style="font-size: 18px; font-weight: bold;">${round.difficulty}</div>
                </div>
                <div style="background: #f5f9f7; padding: 15px; border-radius: 8px;">
                    <div style="font-size: 12px; color: #647c70; margin-bottom: 5px;">Passing Percentage</div>
                    <div style="font-size: 18px; font-weight: bold;">${round.passingPercent}%</div>
                </div>
                <div style="background: #f5f9f7; padding: 15px; border-radius: 8px;">
                    <div style="font-size: 12px; color: #647c70; margin-bottom: 5px;">Questions</div>
                    <div style="font-size: 18px; font-weight: bold;">${round.questions || 0}</div>
                </div>
            </div>
            
            ${round.description ? `
                <div style="margin-bottom: 20px;">
                    <h3 style="margin-bottom: 10px;">Description</h3>
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">${round.description}</div>
                </div>
            ` : ''}
            
            ${round.instructions ? `
                <div style="margin-bottom: 20px;">
                    <h3 style="margin-bottom: 10px;">Instructions</h3>
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; white-space: pre-line;">${round.instructions}</div>
                </div>
            ` : ''}
            
            ${round.requiredSkills ? `
                <div style="margin-bottom: 20px;">
                    <h3 style="margin-bottom: 10px;">Required Skills</h3>
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">${round.requiredSkills}</div>
                </div>
            ` : ''}
            
            ${round.companyName ? `
                <div style="margin-bottom: 20px;">
                    <h3 style="margin-bottom: 10px;">Company Specific</h3>
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                        <div><strong>Company:</strong> ${round.companyName}</div>
                        ${round.jobRole ? `<div><strong>Job Role:</strong> ${round.jobRole}</div>` : ''}
                        ${round.companyTopics ? `<div><strong>Topics:</strong> ${round.companyTopics}</div>` : ''}
                    </div>
                </div>
            ` : ''}
            
            <div style="margin-bottom: 20px;">
                <h3 style="margin-bottom: 10px;">Linked Assessments (${round.assessments?.length || 0})</h3>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                    ${(round.assessments || []).length > 0 ? 
                        round.assessments.map(assessment => `<div style="padding: 5px 0; border-bottom: 1px solid #e3ece7;">• ${assessment}</div>`).join('') :
                        '<div style="color: #647c70; font-style: italic;">No assessments linked</div>'
                    }
                </div>
            </div>
            
            <div style="text-align: center; margin-top: 20px;">
                <button class="btn btn-outline" onclick="closeModal()">Close</button>
                <button class="btn btn-primary" onclick="editRound(${round.id}); closeModal();">Edit Round</button>
            </div>
        </div>
    `;
    
    showModal('Round Details', detailsHtml);
}

// Reports
function loadReports() {
    const container = document.getElementById('reportContent');
    if (!container) return;
    
    // Set default dates
    const today = new Date();
    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(today.getMonth() - 1);
    
    document.getElementById('reportStartDate').value = oneMonthAgo.toISOString().split('T')[0];
    document.getElementById('reportEndDate').value = today.toISOString().split('T')[0];
    
    // Generate initial report
    generateReport();
}

function generateReport() {
    const startDate = document.getElementById('reportStartDate').value;
    const endDate = document.getElementById('reportEndDate').value;
    
    // For demo, generate sample report data
    const reportData = {
        totalAssessments: 24,
        totalStudents: 415,
        averageScore: 72.5,
        completionRate: 89.3,
        topPerformingDepartment: 'CSE',
        weakestTopic: 'Dynamic Programming'
    };
    
    const container = document.getElementById('reportContent');
    container.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin-bottom: 30px;">
            <div class="stat-card">
                <span class="stat-icon green">📝</span>
                <div><small>Total Assessments</small><b>${reportData.totalAssessments}</b></div>
            </div>
            <div class="stat-card">
                <span class="stat-icon blue">👨‍🎓</span>
                <div><small>Students Participated</small><b>${reportData.totalStudents}</b></div>
            </div>
            <div class="stat-card">
                <span class="stat-icon orange">📊</span>
                <div><small>Average Score</small><b>${reportData.averageScore}%</b></div>
            </div>
            <div class="stat-card">
                <span class="stat-icon purple">✅</span>
                <div><small>Completion Rate</small><b>${reportData.completionRate}%</b></div>
            </div>
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px;">
            <div class="panel">
                <div class="panel-head">
                    <div><span>PERFORMANCE ANALYSIS</span>
                        <h3>Department-wise Performance</h3>
                    </div>
                </div>
                <div style="padding: 20px;">
                    <div style="margin-bottom: 15px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                            <span>CSE</span>
                            <span>85%</span>
                        </div>
                        <div style="height: 8px; background: #e3ece7; border-radius: 4px; overflow: hidden;">
                            <div style="width: 85%; height: 100%; background: #0d8b55;"></div>
                        </div>
                    </div>
                    <div style="margin-bottom: 15px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                            <span>IT</span>
                            <span>78%</span>
                        </div>
                        <div style="height: 8px; background: #e3ece7; border-radius: 4px; overflow: hidden;">
                            <div style="width: 78%; height: 100%; background: #0d8b55;"></div>
                        </div>
                    </div>
                    <div style="margin-bottom: 15px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                            <span>AIML</span>
                            <span>82%</span>
                        </div>
                        <div style="height: 8px; background: #e3ece7; border-radius: 4px; overflow: hidden;">
                            <div style="width: 82%; height: 100%; background: #0d8b55;"></div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="panel">
                <div class="panel-head">
                    <div><span>TOPIC ANALYSIS</span>
                        <h3>Topic-wise Performance</h3>
                    </div>
                </div>
                <div style="padding: 20px;">
                    <div style="margin-bottom: 15px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                            <span>Arrays</span>
                            <span>88%</span>
                        </div>
                        <div style="height: 8px; background: #e3ece7; border-radius: 4px; overflow: hidden;">
                            <div style="width: 88%; height: 100%; background: #0d8b55;"></div>
                        </div>
                    </div>
                    <div style="margin-bottom: 15px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                            <span>Strings</span>
                            <span>76%</span>
                        </div>
                        <div style="height: 8px; background: #e3ece7; border-radius: 4px; overflow: hidden;">
                            <div style="width: 76%; height: 100%; background: #0d8b55;"></div>
                        </div>
                    </div>
                    <div style="margin-bottom: 15px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                            <span>Dynamic Programming</span>
                            <span>65%</span>
                        </div>
                        <div style="height: 8px; background: #e3ece7; border-radius: 4px; overflow: hidden;">
                            <div style="width: 65%; height: 100%; background: #dc2626;"></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <div class="panel">
            <div class="panel-head">
                <div><span>RECOMMENDATIONS</span>
                    <h3>Action Items</h3>
                </div>
            </div>
            <div style="padding: 20px;">
                <div style="display: flex; flex-direction: column; gap: 15px;">
                    <div style="display: flex; align-items: flex-start; gap: 10px;">
                        <div style="background: #d4edda; color: #155724; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px;">✓</div>
                        <div>
                            <strong>Top Department:</strong> ${reportData.topPerformingDepartment} is performing well with 85% average score.
                        </div>
                    </div>
                    <div style="display: flex; align-items: flex-start; gap: 10px;">
                        <div style="background: #fff3cd; color: #856404; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px;">!</div>
                        <div>
                            <strong>Weakest Topic:</strong> ${reportData.weakestTopic} needs attention with only 65% average score.
                        </div>
                    </div>
                    <div style="display: flex; align-items: flex-start; gap: 10px;">
                        <div style="background: #cce5ff; color: #004085; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px;">📈</div>
                        <div>
                            <strong>Improvement:</strong> Overall performance increased by 12% compared to last month.
                        </div>
                    </div>
                </div>
            </div>
        </div>
        
        <div style="margin-top: 20px; text-align: center;">
            <button class="btn btn-primary" onclick="exportReport()">📥 Export Report as CSV</button>
        </div>
    `;
}

function exportReport() {
    // In production, this would generate and download a CSV file
    alert('Report export feature will be implemented in the next phase.');
}

// Assessment actions
function viewAssessment(assessmentId) {
    // Navigate to assessment details page
    window.location.href = `cdc-assessment-details.html?id=${assessmentId}`;
}

function editAssessment(assessmentId) {
    // Load assessment data into form and switch to create tab
    switchTab('create');
    alert('Edit mode activated. Loading assessment data...');
    // In production, this would load the assessment data into the form
}

function duplicateAssessment(assessmentId) {
    if (confirm('Duplicate this assessment?')) {
        alert('Assessment duplicated successfully!');
        // In production, this would make API call to duplicate
    }
}

function publishAssessment(assessmentId) {
    if (confirm('Publish this assessment to eligible students?')) {
        alert('Assessment published successfully! Students will be notified.');
        // In production, this would update assessment status and send notifications
    }
}

function viewResults(assessmentId) {
    // Navigate to results page
    window.location.href = `cdc-performance.html?assessment=${assessmentId}`;
}

// Round selection in assessment form
function populateRoundSelection() {
    const roundSelect = document.getElementById('roundSelection');
    if (!roundSelect) return;
    
    // Clear existing options except the first two
    roundSelect.innerHTML = '<option value="">Select Round</option><option value="new">+ Create New Round</option>';
    
    // Add existing rounds
    currentRounds.forEach(round => {
        const option = document.createElement('option');
        option.value = round.id;
        option.textContent = `Round ${round.number}: ${round.name}`;
        option.setAttribute('data-round-number', round.number);
        option.setAttribute('data-round-name', round.name);
        roundSelect.appendChild(option);
    });
}

function updateRoundDetails() {
    const roundSelect = document.getElementById('roundSelection');
    const roundNameInput = document.getElementById('roundNameInput');
    
    if (!roundSelect || !roundNameInput) return;
    
    const selectedValue = roundSelect.value;
    
    if (selectedValue === 'new') {
        // Clear and allow manual entry
        roundNameInput.value = '';
        roundNameInput.readOnly = false;
        roundNameInput.placeholder = 'Enter new round name...';
    } else if (selectedValue) {
        // Get selected round
        const selectedOption = roundSelect.options[roundSelect.selectedIndex];
        const roundName = selectedOption.getAttribute('data-round-name') || '';
        const roundNumber = selectedOption.getAttribute('data-round-number') || '';
        
        // Auto-fill round name
        roundNameInput.value = roundName;
        roundNameInput.readOnly = true;
        
        // Also update round number in form
        const roundNumberInput = document.querySelector('select[name="roundNumber"]');
        if (roundNumberInput) {
            roundNumberInput.value = roundNumber;
        }
    } else {
        // Clear if no selection
        roundNameInput.value = '';
        roundNameInput.readOnly = false;
        roundNameInput.placeholder = 'Eg: Aptitude Round, Coding Round';
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    // Set default date for assessment creation
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    
    document.querySelector('input[name="startDate"]').value = tomorrow.toISOString().split('T')[0];
    document.querySelector('input[name="endDate"]').value = tomorrow.toISOString().split('T')[0];
    document.querySelector('input[name="startTime"]').value = '10:00';
    document.querySelector('input[name="endTime"]').value = '11:00';
    
    // Load rounds first
    loadRounds();
    
    // Populate round selection
    populateRoundSelection();
    
    // Load question bank
    loadQuestionBank();
    
    // Load assessments
    loadAssessments();
});