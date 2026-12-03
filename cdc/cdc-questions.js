// CDC Question Management JavaScript

let questions = [];
let filteredQuestions = [];
let currentPage = 1;
const questionsPerPage = 20;
let topics = new Set();
let categories = [];

// Tab switching
function switchQuestionTab(tabName) {
    // Update tab styles
    document.querySelectorAll('.question-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    // Activate selected tab
    document.querySelector(`[onclick="switchQuestionTab('${tabName}')"]`).classList.add('active');
    document.getElementById(`${tabName}Tab`).classList.add('active');
    
    // Load data for the tab
    switch(tabName) {
        case 'browse':
            loadQuestions();
            break;
        case 'create':
            initializeQuestionForm();
            break;
        case 'categories':
            loadCategories();
            break;
    }
}

// Load questions from backend
async function loadQuestions() {
    try {
        const token = localStorage.getItem('jwt');
        if (!token) return;
        
        const response = await fetch('http://localhost:5000/api/questions', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            questions = await response.json();
            processQuestionsData(questions);
            renderQuestions(questions);
            updateStatistics();
            populateTopicFilter();
            renderTopicCloud();
        } else {
            // For demo, use sample questions
            questions = getSampleQuestions();
            processQuestionsData(questions);
            renderQuestions(questions);
            updateStatistics();
            populateTopicFilter();
            renderTopicCloud();
        }
    } catch (error) {
        console.error('Failed to load questions:', error);
        // For demo, use sample questions
        questions = getSampleQuestions();
        processQuestionsData(questions);
        renderQuestions(questions);
        updateStatistics();
        populateTopicFilter();
        renderTopicCloud();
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
            difficulty: 'medium',
            tags: ['algorithms', 'searching', 'complexity'],
            category: 'technical',
            createdAt: new Date().toISOString()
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
            difficulty: 'easy',
            tags: ['strings', 'algorithms', 'beginner'],
            category: 'coding',
            createdAt: new Date().toISOString()
        },
        {
            id: 3,
            type: 'mcq',
            text: 'What does SQL stand for?',
            options: ['Structured Query Language', 'Simple Query Language', 'Standard Query Language', 'System Query Language'],
            correctAnswer: 'Structured Query Language',
            marks: 1,
            topic: 'Database',
            difficulty: 'easy',
            tags: ['database', 'sql', 'basics'],
            category: 'technical',
            createdAt: new Date().toISOString()
        },
        {
            id: 4,
            type: 'written',
            text: 'Explain the difference between TCP and UDP protocols.',
            marks: 5,
            topic: 'Networking',
            difficulty: 'medium',
            tags: ['networking', 'protocols', 'tcp', 'udp'],
            category: 'technical',
            createdAt: new Date().toISOString()
        },
        {
            id: 5,
            type: 'coding',
            text: 'Implement a function to find the factorial of a number.',
            language: 'python',
            testCases: [
                { input: '5', output: '120' },
                { input: '0', output: '1' },
                { input: '7', output: '5040' }
            ],
            marks: 15,
            topic: 'Recursion',
            difficulty: 'medium',
            tags: ['recursion', 'algorithms', 'python'],
            category: 'coding',
            createdAt: new Date().toISOString()
        },
        {
            id: 6,
            type: 'mcq',
            text: 'What is the output of 5 + "5" in JavaScript?',
            options: ['10', '55', 'Error', 'NaN'],
            correctAnswer: '55',
            marks: 1,
            topic: 'JavaScript',
            difficulty: 'easy',
            tags: ['javascript', 'type-coercion'],
            category: 'coding',
            createdAt: new Date().toISOString()
        },
        {
            id: 7,
            type: 'mcq',
            text: 'Which data structure uses LIFO principle?',
            options: ['Queue', 'Stack', 'Array', 'Linked List'],
            correctAnswer: 'Stack',
            marks: 1,
            topic: 'Data Structures',
            difficulty: 'easy',
            tags: ['data-structures', 'stack', 'lifo'],
            category: 'technical',
            createdAt: new Date().toISOString()
        },
        {
            id: 8,
            type: 'coding',
            text: 'Check if a string is a palindrome.',
            language: 'java',
            testCases: [
                { input: '"racecar"', output: 'true' },
                { input: '"hello"', output: 'false' },
                { input: '"madam"', output: 'true' }
            ],
            marks: 10,
            topic: 'Strings',
            difficulty: 'medium',
            tags: ['strings', 'palindrome', 'java'],
            category: 'coding',
            createdAt: new Date().toISOString()
        },
        {
            id: 9,
            type: 'written',
            text: 'Explain the concept of polymorphism in OOP.',
            marks: 5,
            topic: 'OOP',
            difficulty: 'medium',
            tags: ['oop', 'polymorphism', 'concepts'],
            category: 'technical',
            createdAt: new Date().toISOString()
        },
        {
            id: 10,
            type: 'mcq',
            text: 'What is the primary key in a database?',
            options: ['A key that uniquely identifies each record', 'A foreign key', 'An index key', 'A composite key'],
            correctAnswer: 'A key that uniquely identifies each record',
            marks: 1,
            topic: 'Database',
            difficulty: 'easy',
            tags: ['database', 'primary-key', 'basics'],
            category: 'technical',
            createdAt: new Date().toISOString()
        }
    ];
}

function processQuestionsData(questions) {
    // Extract unique topics
    topics = new Set(questions.map(q => q.topic));
    
    // Initialize filtered questions
    filteredQuestions = [...questions];
}

function updateStatistics() {
    const total = questions.length;
    const mcqCount = questions.filter(q => q.type === 'mcq').length;
    const codingCount = questions.filter(q => q.type === 'coding').length;
    const writtenCount = questions.filter(q => q.type === 'written').length;
    
    document.getElementById('totalQuestions').textContent = total;
    document.getElementById('mcqCount').textContent = mcqCount;
    document.getElementById('codingCount').textContent = codingCount;
    document.getElementById('writtenCount').textContent = writtenCount;
}

function populateTopicFilter() {
    const topicFilter = document.getElementById('topicFilter');
    if (!topicFilter) return;
    
    // Clear existing options except "All Topics"
    topicFilter.innerHTML = '<option value="all">All Topics</option>';
    
    // Add topic options
    Array.from(topics).sort().forEach(topic => {
        const option = document.createElement('option');
        option.value = topic;
        option.textContent = topic;
        topicFilter.appendChild(option);
    });
}

function renderTopicCloud() {
    const topicCloud = document.getElementById('topicCloud');
    if (!topicCloud) return;
    
    // Count topic frequency
    const topicCounts = {};
    questions.forEach(q => {
        topicCounts[q.topic] = (topicCounts[q.topic] || 0) + 1;
    });
    
    // Convert to array and sort by frequency
    const topicsArray = Object.entries(topicCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15); // Show top 15 topics
    
    topicCloud.innerHTML = topicsArray.map(([topic, count]) => `
        <span class="topic-tag" onclick="filterByTopic('${topic}')">
            ${topic} (${count})
        </span>
    `).join('');
}

function filterByTopic(topic) {
    document.getElementById('topicFilter').value = topic;
    filterQuestions();
}

function renderQuestions(questionsToRender) {
    const container = document.getElementById('questionsGrid');
    if (!container) return;
    
    if (!questionsToRender || questionsToRender.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1;">
                <div style="font-size: 48px; margin-bottom: 15px;">❓</div>
                <h3 style="margin-bottom: 10px;">No Questions Found</h3>
                <p style="color: #647c70; margin-bottom: 20px;">Create your first question to get started.</p>
                <button class="btn btn-primary" onclick="switchQuestionTab('create')">Create Question</button>
            </div>
        `;
        return;
    }
    
    // Calculate pagination
    const startIndex = (currentPage - 1) * questionsPerPage;
    const endIndex = startIndex + questionsPerPage;
    const pageQuestions = questionsToRender.slice(startIndex, endIndex);
    
    container.innerHTML = pageQuestions.map(question => `
        <div class="question-card">
            <div class="question-header">
                <div>
                    <span class="question-type-badge badge-${question.type}">${question.type.toUpperCase()}</span>
                    <div class="question-meta">
                        <span class="meta-tag">${question.topic}</span>
                        <span class="meta-tag">${question.difficulty}</span>
                        <span class="meta-tag">${question.marks} marks</span>
                    </div>
                </div>
                <div style="font-size: 12px; color: #647c70;">
                    ${formatDate(question.createdAt)}
                </div>
            </div>
            <div class="question-text">
                ${question.text.substring(0, 150)}${question.text.length > 150 ? '...' : ''}
            </div>
            ${renderQuestionPreview(question)}
            <div class="question-actions">
                <button class="btn btn-outline" onclick="editQuestion(${question.id})" style="font-size: 12px; padding: 5px 10px;">Edit</button>
                <button class="btn btn-outline" onclick="deleteQuestion(${question.id})" style="font-size: 12px; padding: 5px 10px;">Delete</button>
                <button class="btn btn-outline" onclick="viewQuestion(${question.id})" style="font-size: 12px; padding: 5px 10px;">View</button>
                <button class="btn btn-outline" onclick="duplicateQuestion(${question.id})" style="font-size: 12px; padding: 5px 10px;">Duplicate</button>
            </div>
        </div>
    `).join('');
}

function renderQuestionPreview(question) {
    if (question.type === 'mcq') {
        return `
            <div class="question-preview">
                <div class="mcq-options-preview">
                    ${question.options.slice(0, 2).map((option, index) => `
                        <div class="mcq-option-preview ${option === question.correctAnswer ? 'correct' : ''}">
                            ${String.fromCharCode(65 + index)}. ${option}
                        </div>
                    `).join('')}
                    ${question.options.length > 2 ? `<div style="color: #647c70; font-style: italic;">+ ${question.options.length - 2} more options</div>` : ''}
                </div>
            </div>
        `;
    } else if (question.type === 'coding') {
        return `
            <div class="question-preview">
                <div style="color: #647c70; font-size: 12px;">
                    <strong>Language:</strong> ${question.language}
                </div>
                <div class="test-case-preview">
                    <strong>Test Cases:</strong> ${question.testCases.length}
                </div>
            </div>
        `;
    } else if (question.type === 'written') {
        return `
            <div class="question-preview">
                <div style="color: #647c70; font-size: 12px;">
                    Written answer question
                </div>
            </div>
        `;
    }
    return '';
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString();
}

function filterQuestions() {
    const searchTerm = document.getElementById('questionSearch').value.toLowerCase();
    const typeFilter = document.getElementById('typeFilter').value;
    const topicFilter = document.getElementById('topicFilter').value;
    const difficultyFilter = document.getElementById('difficultyFilter').value;
    
    filteredQuestions = questions.filter(question => {
        // Search filter
        const matchesSearch = searchTerm === '' || 
            question.text.toLowerCase().includes(searchTerm) ||
            question.topic.toLowerCase().includes(searchTerm) ||
            (question.tags && question.tags.some(tag => tag.toLowerCase().includes(searchTerm)));
        
        // Type filter
        const matchesType = typeFilter === 'all' || question.type === typeFilter;
        
        // Topic filter
        const matchesTopic = topicFilter === 'all' || question.topic === topicFilter;
        
        // Difficulty filter
        const matchesDifficulty = difficultyFilter === 'all' || question.difficulty === difficultyFilter;
        
        return matchesSearch && matchesType && matchesTopic && matchesDifficulty;
    });
    
    currentPage = 1;
    renderQuestions(filteredQuestions);
}

function loadMoreQuestions() {
    const totalPages = Math.ceil(filteredQuestions.length / questionsPerPage);
    if (currentPage < totalPages) {
        currentPage++;
        renderQuestions(filteredQuestions);
    } else {
        alert('No more questions to load.');
    }
}

// Question Form Functions
function initializeQuestionForm() {
    // Set default question type
    document.getElementById('questionType').value = 'mcq';
    updateQuestionForm();
    
    // Add initial MCQ options
    addMcqOption();
    addMcqOption();
    
    // Add initial test case for coding questions
    addTestCase();
    
    // Populate topic suggestions
    populateTopicSuggestions();
}

function updateQuestionForm() {
    const type = document.getElementById('questionType').value;
    
    // Show/hide sections based on question type
    document.getElementById('mcqSection').style.display = type === 'mcq' ? 'block' : 'none';
    document.getElementById('codingSection').style.display = type === 'coding' ? 'block' : 'none';
    document.getElementById('writtenSection').style.display = type === 'written' ? 'block' : 'none';
    
    // Update form based on type
    if (type === 'mcq') {
        updateMcqOptions();
    }
}

function populateTopicSuggestions() {
    const datalist = document.getElementById('topicSuggestions');
    if (!datalist) return;
    
    datalist.innerHTML = Array.from(topics).map(topic => `
        <option value="${topic}">${topic}</option>
    `).join('');
}

let mcqOptionCount = 0;

function addMcqOption() {
    mcqOptionCount++;
    const container = document.getElementById('mcqOptionsContainer');
    const optionId = `option${mcqOptionCount}`;
    
    const optionRow = document.createElement('div');
    optionRow.className = 'option-row';
    optionRow.id = `optionRow${mcqOptionCount}`;
    optionRow.innerHTML = `
        <input type="text" id="${optionId}" placeholder="Enter option text..." oninput="updateCorrectAnswerOptions()">
        <button type="button" onclick="removeMcqOption(${mcqOptionCount})">×</button>
    `;
    
    container.appendChild(optionRow);
    updateCorrectAnswerOptions();
}

function removeMcqOption(optionNumber) {
    const row = document.getElementById(`optionRow${optionNumber}`);
    if (row) {
        row.remove();
        updateCorrectAnswerOptions();
    }
}

function updateCorrectAnswerOptions() {
    const select = document.getElementById('correctAnswerSelect');
    if (!select) return;
    
    // Get all option values
    const options = [];
    for (let i = 1; i <= mcqOptionCount; i++) {
        const input = document.getElementById(`option${i}`);
        if (input && input.value.trim()) {
            options.push(input.value);
        }
    }
    
    // Update select options
    select.innerHTML = options.map((option, index) => `
        <option value="${option}">${String.fromCharCode(65 + index)}. ${option}</option>
    `).join('');
}

let testCaseCount = 0;

function addTestCase() {
    testCaseCount++;
    const container = document.getElementById('testCasesContainer');
    
    const testCaseDiv = document.createElement('div');
    testCaseDiv.className = 'test-case-row';
    testCaseDiv.id = `testCase${testCaseCount}`;
    testCaseDiv.innerHTML = `
        <div class="test-case-header">
            <strong>Test Case ${testCaseCount}</strong>
            <button type="button" onclick="removeTestCase(${testCaseCount})" style="background: #dc2626; color: white; border: none; padding: 2px 8px; border-radius: 4px; cursor: pointer;">×</button>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px;">
            <div>
                <label style="font-size: 12px;">Input</label>
                <textarea style="width: 100%; font-family: monospace; font-size: 12px;" rows="2" placeholder="Input value..."></textarea>
            </div>
            <div>
                <label style="font-size: 12px;">Expected Output</label>
                <textarea style="width: 100%; font-family: monospace; font-size: 12px;" rows="2" placeholder="Expected output..."></textarea>
            </div>
        </div>
    `;
    
    container.appendChild(testCaseDiv);
}

function removeTestCase(caseNumber) {
    const testCase = document.getElementById(`testCase${caseNumber}`);
    if (testCase) {
        testCase.remove();
    }
}

function previewQuestion() {
    const form = document.getElementById('questionForm');
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());
    
    // Validate form
    if (!data.text || !data.topic || !data.difficulty || !data.marks) {
        alert('Please fill in all required fields.');
        return;
    }
    
    // Build question object for preview
    const question = {
        type: data.type,
        text: data.text,
        topic: data.topic,
        difficulty: data.difficulty,
        marks: parseInt(data.marks),
        explanation: data.explanation || '',
        tags: data.tags ? data.tags.split(',').map(tag => tag.trim()) : [],
        category: data.category || '',
        createdAt: new Date().toISOString()
    };
    
    if (data.type === 'mcq') {
        // Get MCQ options
        const options = [];
        for (let i = 1; i <= mcqOptionCount; i++) {
            const input = document.getElementById(`option${i}`);
            if (input && input.value.trim()) {
                options.push(input.value);
            }
        }
        
        if (options.length < 2) {
            alert('Please add at least 2 MCQ options.');
            return;
        }
        
        question.options = options;
        question.correctAnswer = data.correctAnswer;
    } else if (data.type === 'coding') {
        question.language = data.language;
        question.timeLimit = data.timeLimit ? parseInt(data.timeLimit) : 30;
        question.starterCode = data.starterCode || '';
        
        // Get test cases
        const testCases = [];
        for (let i = 1; i <= testCaseCount; i++) {
            const testCaseDiv = document.getElementById(`testCase${i}`);
            if (testCaseDiv) {
                const inputs = testCaseDiv.querySelectorAll('textarea');
                if (inputs[0] && inputs[0].value.trim() && inputs[1] && inputs[1].value.trim()) {
                    testCases.push({
                        input: inputs[0].value,
                        output: inputs[1].value
                    });
                }
            }
        }
        
        if (testCases.length === 0) {
            alert('Please add at least one test case for coding questions.');
            return;
        }
        
        question.testCases = testCases;
    } else if (data.type === 'written') {
        question.expectedLength = data.expectedLength ? parseInt(data.expectedLength) : 200;
        question.evaluationCriteria = data.evaluationCriteria || '';
        question.sampleAnswer = data.sampleAnswer || '';
    }
    
    // Show preview modal
    showQuestionPreview(question);
}

function showQuestionPreview(question) {
    const modal = document.getElementById('previewModal');
    const content = document.getElementById('questionPreviewContent');
    
    let previewHtml = `
        <div class="question-full-preview">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
                <div>
                    <span class="question-type-badge badge-${question.type}">${question.type.toUpperCase()}</span>
                    <div style="margin-top: 10px;">
                        <strong>Topic:</strong> ${question.topic}<br>
                        <strong>Difficulty:</strong> ${question.difficulty}<br>
                        <strong>Marks:</strong> ${question.marks}
                    </div>
                </div>
            </div>
            
            <div style="margin-bottom: 20px;">
                <h3 style="margin-bottom: 10px;">Question:</h3>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px;">
                    ${question.text}
                </div>
            </div>
    `;
    
    if (question.explanation) {
        previewHtml += `
            <div style="margin-bottom: 20px;">
                <h3 style="margin-bottom: 10px;">Explanation:</h3>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px;">
                    ${question.explanation}
                </div>
            </div>
        `;
    }
    
    if (question.type === 'mcq') {
        previewHtml += `
            <div style="margin-bottom: 20px;">
                <h3 style="margin-bottom: 10px;">Options:</h3>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px;">
                    ${question.options.map((option, index) => `
                        <div class="mcq-option-preview ${option === question.correctAnswer ? 'correct' : ''}" style="margin-bottom: 8px;">
                            ${String.fromCharCode(65 + index)}. ${option}
                        </div>
                    `).join('')}
                </div>
                <div style="margin-top: 10px; color: #0d8b55; font-weight: bold;">
                    Correct Answer: ${question.correctAnswer}
                </div>
            </div>
        `;
    } else if (question.type === 'coding') {
        previewHtml += `
            <div style="margin-bottom: 20px;">
                <h3 style="margin-bottom: 10px;">Coding Details:</h3>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px;">
                    <div><strong>Language:</strong> ${question.language}</div>
                    <div><strong>Time Limit:</strong> ${question.timeLimit} seconds</div>
                    <div><strong>Test Cases:</strong> ${question.testCases.length}</div>
                </div>
            </div>
        `;
        
        if (question.starterCode) {
            previewHtml += `
                <div style="margin-bottom: 20px;">
                    <h3 style="margin-bottom: 10px;">Starter Code:</h3>
                    <div style="background: #2d3748; color: white; padding: 15px; border-radius: 5px; font-family: monospace; font-size: 12px; overflow-x: auto;">
                        ${question.starterCode}
                    </div>
                </div>
            `;
        }
    } else if (question.type === 'written') {
        previewHtml += `
            <div style="margin-bottom: 20px;">
                <h3 style="margin-bottom: 10px;">Written Answer Requirements:</h3>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 5px;">
                    <div><strong>Expected Length:</strong> ${question.expectedLength} words</div>
                    ${question.evaluationCriteria ? `<div><strong>Evaluation Criteria:</strong><br>${question.evaluationCriteria}</div>` : ''}
                </div>
            </div>
        `;
    }
    
    if (question.tags && question.tags.length > 0) {
        previewHtml += `
            <div style="margin-bottom: 20px;">
                <h3 style="margin-bottom: 10px;">Tags:</h3>
                <div>
                    ${question.tags.map(tag => `<span class="meta-tag">${tag}</span>`).join(' ')}
                </div>
            </div>
        `;
    }
    
    previewHtml += `</div>`;
    content.innerHTML = previewHtml;
    modal.style.display = 'flex';
    
    // Store question for saving
    window.previewQuestionData = question;
}

function closePreviewModal() {
    document.getElementById('previewModal').style.display = 'none';
}

function saveQuestionFromPreview() {
    if (!window.previewQuestionData) return;
    
    // Save the question (in production, this would make API call)
    const newId = questions.length > 0 ? Math.max(...questions.map(q => q.id)) + 1 : 1;
    const questionToSave = {
        ...window.previewQuestionData,
        id: newId
    };
    
    questions.unshift(questionToSave); // Add to beginning
    processQuestionsData(questions);
    renderQuestions(questions);
    updateStatistics();
    renderTopicCloud();
    
    alert('Question saved successfully!');
    closePreviewModal();
    resetForm();
    switchQuestionTab('browse');
}

function saveQuestion(event) {
    event.preventDefault();
    previewQuestion(); // Use preview to validate and save
}

function resetForm() {
    document.getElementById('questionForm').reset();
    document.getElementById('mcqOptionsContainer').innerHTML = '';
    document.getElementById('testCasesContainer').innerHTML = '';
    mcqOptionCount = 0;
    testCaseCount = 0;
    initializeQuestionForm();
}

// Question actions
function editQuestion(questionId) {
    const question = questions.find(q => q.id === questionId);
    if (!question) return;
    
    // Switch to create tab
    switchQuestionTab('create');
    
    // TODO: Load question data into form
    alert(`Edit mode for question ${questionId}. This feature will be implemented in the next phase.`);
}

function deleteQuestion(questionId) {
    if (confirm('Are you sure you want to delete this question?')) {
        questions = questions.filter(q => q.id !== questionId);
        processQuestionsData(questions);
        renderQuestions(questions);
        updateStatistics();
        renderTopicCloud();
        alert('Question deleted successfully!');
    }
}

function viewQuestion(questionId) {
    const question = questions.find(q => q.id === questionId);
    if (!question) return;
    
    showQuestionPreview(question);
}

function duplicateQuestion(questionId) {
    const question = questions.find(q => q.id === questionId);
    if (!question) return;
    
    const duplicatedQuestion = {
        ...question,
        id: questions.length > 0 ? Math.max(...questions.map(q => q.id)) + 1 : 1,
        text: `[Copy] ${question.text}`
    };
    
    questions.unshift(duplicatedQuestion);
    processQuestionsData(questions);
    renderQuestions(questions);
    updateStatistics();
    alert('Question duplicated successfully!');
}

// Import/Export functions
function exportQuestions() {
    // In production, this would generate and download CSV
    const csvContent = convertQuestionsToCSV(questions);
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'questions_export.csv';
    a.click();
    window.URL.revokeObjectURL(url);
}

function convertQuestionsToCSV(questions) {
    const headers = ['Type', 'Text', 'Topic', 'Difficulty', 'Marks', 'Options', 'Correct Answer', 'Language', 'Tags'];
    const rows = questions.map(q => {
        const row = [
            q.type,
            `"${q.text.replace(/"/g, '""')}"`,
            q.topic,
            q.difficulty,
            q.marks,
            q.type === 'mcq' ? `"${(q.options || []).join('|')}"` : '',
            q.type === 'mcq' ? q.correctAnswer : '',
            q.type === 'coding' ? q.language : '',
            q.tags ? q.tags.join(',') : ''
        ];
        return row.join(',');
    });
    
    return [headers.join(','), ...rows].join('\n');
}

function importQuestions() {
    alert('Import feature will be implemented in the next phase.');
}

function downloadTemplate() {
    const template = `Type,Text,Topic,Difficulty,Marks,Options,Correct Answer,Language,Tags
mcq,"What is 2+2?","Math","easy",1,"2|3|4|5",4,,"math,basics"
coding,"Print Hello World","Basics","easy",10,,,python,"hello-world,basics"
written,"Explain OOP","OOP","medium",5,,,,,"oop,concepts"`;
    
    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'question_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
}

// Categories management
function loadCategories() {
    categories = [
        { id: 1, name: 'Aptitude', description: 'Quantitative and logical reasoning', questionCount: 45 },
        { id: 2, name: 'Coding', description: 'Programming and algorithm questions', questionCount: 120 },
        { id: 3, name: 'Technical', description: 'Technical knowledge and concepts', questionCount: 85 },
        { id: 4, name: 'Logical Reasoning', description: 'Puzzles and logical problems', questionCount: 60 },
        { id: 5, name: 'Verbal Ability', description: 'English and communication skills', questionCount: 40 }
    ];
    
    renderCategories();
}

function renderCategories() {
    const container = document.getElementById('categoriesList');
    if (!container) return;
    
    container.innerHTML = categories.map(category => `
        <div class="question-card" style="margin-bottom: 15px;">
            <div class="question-header">
                <div>
                    <h3 style="margin-bottom: 5px;">${category.name}</h3>
                    <p style="color: #647c70; font-size: 14px;">${category.description}</p>
                    <div class="question-meta">
                        <span class="meta-tag">${category.questionCount} questions</span>
                    </div>
                </div>
                <div>
                    <button class="btn btn-outline" onclick="editCategory(${category.id})" style="font-size: 12px; padding: 5px 10px;">Edit</button>
                    <button class="btn btn-outline" onclick="deleteCategory(${category.id})" style="font-size: 12px; padding: 5px 10px;">Delete</button>
                </div>
            </div>
        </div>
    `).join('');
}

function addNewCategory() {
    const name = prompt('Enter category name:');
    if (!name) return;
    
    const description = prompt('Enter category description:');
    
    const newCategory = {
        id: categories.length + 1,
        name,
        description: description || '',
        questionCount: 0
    };
    
    categories.push(newCategory);
    renderCategories();
    alert('Category added successfully!');
}

function editCategory(categoryId) {
    const category = categories.find(c => c.id === categoryId);
    if (!category) return;
    
    const newName = prompt('Enter new category name:', category.name);
    if (newName) category.name = newName;
    
    const newDescription = prompt('Enter new description:', category.description);
    if (newDescription !== null) category.description = newDescription;
    
    renderCategories();
}

function deleteCategory(categoryId) {
    if (confirm('Are you sure you want to delete this category?')) {
        categories = categories.filter(c => c.id !== categoryId);
        renderCategories();
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    // Load questions on page load
    loadQuestions();
    
    // Initialize question form if on create tab
    if (document.getElementById('createTab') && document.getElementById('createTab').classList.contains('active')) {
        initializeQuestionForm();
    }
});