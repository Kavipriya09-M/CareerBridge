// Assessment Interface JavaScript
let currentAssessment = {
    id: null,
    title: '',
    category: '',
    round: '',
    duration: 30,
    totalQuestions: 20,
    questions: [],
    currentQuestionIndex: 0,
    answers: {},
    markedQuestions: new Set(),
    startTime: null,
    timerInterval: null,
    remainingTime: 30 * 60, // 30 minutes in seconds
    codeEditor: null,
    isFullscreen: false,
    assessmentType: 'practice' // 'practice' or 'assigned'
};

// Initialize CodeMirror editor
function initializeCodeEditor() {
    const textarea = document.getElementById('codeEditor');
    if (textarea) {
        currentAssessment.codeEditor = CodeMirror.fromTextArea(textarea, {
            mode: 'javascript',
            theme: 'monokai',
            lineNumbers: true,
            indentUnit: 4,
            tabSize: 4,
            matchBrackets: true,
            autoCloseBrackets: true,
            extraKeys: {
                'Ctrl-Space': 'autocomplete',
                'Tab': function(cm) {
                    cm.replaceSelection('    ', 'end');
                }
            }
        });
        
        // Update editor mode when language changes
        document.getElementById('languageSelector').addEventListener('change', function(e) {
            const mode = getModeForLanguage(e.target.value);
            currentAssessment.codeEditor.setOption('mode', mode);
        });
    }
}

function getModeForLanguage(lang) {
    switch(lang) {
        case 'python': return 'python';
        case 'java': 
        case 'cpp':
        case 'c': return 'clike';
        default: return 'javascript';
    }
}

// Start practice session
function startPractice(type) {
    currentAssessment.assessmentType = 'practice';
    currentAssessment.category = getCategoryFromType(type);
    currentAssessment.title = getTitleFromType(type);
    
    // Load sample questions based on type
    loadSampleQuestions(type);
    
    // Enter assessment mode
    enterAssessmentMode();
}

function getCategoryFromType(type) {
    const categories = {
        'aptitude': 'Aptitude',
        'coding': 'Coding',
        'technical': 'Technical',
        'mock': 'Mock Assessment'
    };
    return categories[type] || 'Practice';
}

function getTitleFromType(type) {
    const titles = {
        'aptitude': 'Aptitude Practice Assessment',
        'coding': 'Coding Challenge',
        'technical': 'Technical Quiz',
        'mock': 'Mock Placement Test'
    };
    return titles[type] || 'Practice Assessment';
}

// Load sample questions (in production, these would come from API)
function loadSampleQuestions(type) {
    currentAssessment.questions = [];
    
    if (type === 'aptitude') {
        // Aptitude questions
        for (let i = 1; i <= 20; i++) {
            currentAssessment.questions.push({
                id: i,
                type: 'mcq',
                text: `Aptitude Question ${i}: What is 25% of 200?`,
                options: ['25', '50', '75', '100'],
                correctAnswer: '50',
                marks: 1,
                topic: 'Percentage'
            });
        }
    } else if (type === 'coding') {
        // Coding questions
        for (let i = 1; i <= 5; i++) {
            currentAssessment.questions.push({
                id: i,
                type: 'coding',
                text: `Coding Question ${i}: Write a function to find the factorial of a number.`,
                language: 'javascript',
                testCases: [
                    { input: '5', output: '120' },
                    { input: '0', output: '1' },
                    { input: '7', output: '5040' }
                ],
                marks: 10,
                topic: 'Functions'
            });
        }
    } else if (type === 'technical') {
        // Technical questions
        for (let i = 1; i <= 15; i++) {
            currentAssessment.questions.push({
                id: i,
                type: 'mcq',
                text: `Technical Question ${i}: What is the time complexity of binary search?`,
                options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
                correctAnswer: 'O(log n)',
                marks: 1,
                topic: 'Algorithms'
            });
        }
    } else {
        // Mock assessment mix
        for (let i = 1; i <= 10; i++) {
            currentAssessment.questions.push({
                id: i,
                type: 'mcq',
                text: `Mock Question ${i}: General aptitude question...`,
                options: ['Option A', 'Option B', 'Option C', 'Option D'],
                correctAnswer: 'Option B',
                marks: 1,
                topic: 'General'
            });
        }
        for (let i = 11; i <= 15; i++) {
            currentAssessment.questions.push({
                id: i,
                type: 'coding',
                text: `Coding Question ${i-10}: Implement a function...`,
                language: 'python',
                testCases: [],
                marks: 15,
                topic: 'Programming'
            });
        }
    }
    
    currentAssessment.totalQuestions = currentAssessment.questions.length;
    currentAssessment.duration = type === 'mock' ? 60 : 30; // Mock tests are longer
    currentAssessment.remainingTime = currentAssessment.duration * 60;
}

// Enter assessment mode
function enterAssessmentMode() {
    // Hide practice zone, show assessment interface
    document.getElementById('practiceZone').style.display = 'none';
    document.getElementById('assessmentInterface').style.display = 'block';
    
    // Initialize UI
    updateAssessmentHeader();
    generateQuestionNavigation();
    loadQuestion(0);
    startTimer();
    
    // Enter fullscreen if not already
    if (!currentAssessment.isFullscreen) {
        enterFullscreen();
    }
    
    // Initialize code editor
    if (!currentAssessment.codeEditor) {
        setTimeout(initializeCodeEditor, 100);
    }
    
    // Update student info (in production, this would come from API)
    const user = JSON.parse(localStorage.getItem('placementUser') || '{}');
    if (user) {
        document.getElementById('studentName').textContent = user.name || 'Student';
        document.getElementById('registerNumber').textContent = user.registerNumber || '22CS001';
        document.getElementById('studentDept').textContent = user.department || 'CSE';
    }
}

// Update assessment header
function updateAssessmentHeader() {
    document.getElementById('assessmentTitle').textContent = currentAssessment.title;
    document.getElementById('assessmentInfo').textContent = 
        `${currentAssessment.category} • ${currentAssessment.round || 'Practice'} • ${currentAssessment.duration} min`;
    document.getElementById('assessmentName').textContent = currentAssessment.title;
    document.getElementById('assessmentCategory').textContent = currentAssessment.category;
    document.getElementById('assessmentRound').textContent = currentAssessment.round || 'Practice';
    document.getElementById('totalQuestions').textContent = currentAssessment.totalQuestions;
}

// Generate question navigation
function generateQuestionNavigation() {
    const navContainer = document.getElementById('questionNav');
    navContainer.innerHTML = '';
    
    for (let i = 0; i < currentAssessment.totalQuestions; i++) {
        const btn = document.createElement('button');
        btn.className = 'question-nav-btn';
        btn.textContent = i + 1;
        btn.onclick = () => loadQuestion(i);
        
        if (i === currentAssessment.currentQuestionIndex) {
            btn.classList.add('active');
        }
        
        if (currentAssessment.answers[i] !== undefined) {
            btn.classList.add('answered');
        }
        
        if (currentAssessment.markedQuestions.has(i)) {
            btn.classList.add('marked');
        }
        
        navContainer.appendChild(btn);
    }
    
    updateStatusSummary();
}

// Update status summary
function updateStatusSummary() {
    const answered = Object.keys(currentAssessment.answers).length;
    const marked = currentAssessment.markedQuestions.size;
    const current = currentAssessment.currentQuestionIndex + 1;
    
    document.getElementById('answeredCount').textContent = answered;
    document.getElementById('unansweredCount').textContent = currentAssessment.totalQuestions - answered;
    document.getElementById('markedCount').textContent = marked;
    document.getElementById('currentQuestion').textContent = current;
}

// Load question
function loadQuestion(index) {
    if (index < 0 || index >= currentAssessment.totalQuestions) return;
    
    // Save current answer before switching
    saveCurrentAnswer();
    
    currentAssessment.currentQuestionIndex = index;
    const question = currentAssessment.questions[index];
    
    // Update UI
    document.getElementById('questionNumber').textContent = index + 1;
    document.getElementById('questionTotal').textContent = currentAssessment.totalQuestions;
    document.getElementById('questionType').textContent = question.type.toUpperCase();
    document.getElementById('questionText').textContent = question.text;
    
    // Hide all question types
    document.getElementById('mcqOptions').style.display = 'none';
    document.getElementById('codingEditor').style.display = 'none';
    document.getElementById('writtenAnswer').style.display = 'none';
    
    // Show appropriate question type
    if (question.type === 'mcq') {
        loadMCQQuestion(question);
    } else if (question.type === 'coding') {
        loadCodingQuestion(question);
    } else if (question.type === 'written') {
        loadWrittenQuestion(question);
    }
    
    // Update navigation buttons
    updateNavigationButtons();
    generateQuestionNavigation();
    
    // Update buttons
    document.getElementById('prevBtn').disabled = index === 0;
    document.getElementById('nextBtn').disabled = index === currentAssessment.totalQuestions - 1;
}

// Load MCQ question
function loadMCQQuestion(question) {
    const optionsContainer = document.getElementById('mcqOptions');
    optionsContainer.style.display = 'block';
    optionsContainer.innerHTML = '';
    
    question.options.forEach((option, optionIndex) => {
        const optionDiv = document.createElement('div');
        optionDiv.className = 'mcq-option';
        
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = `question-${question.id}`;
        radio.value = optionIndex;
        radio.checked = currentAssessment.answers[question.id - 1] === optionIndex;
        
        radio.onchange = () => {
            currentAssessment.answers[question.id - 1] = optionIndex;
            generateQuestionNavigation();
        };
        
        const label = document.createElement('span');
        label.textContent = `${String.fromCharCode(65 + optionIndex)}. ${option}`;
        
        optionDiv.appendChild(radio);
        optionDiv.appendChild(label);
        optionsContainer.appendChild(optionDiv);
        
        // Add click handler to select option
        optionDiv.onclick = () => {
            radio.checked = true;
            radio.dispatchEvent(new Event('change'));
        };
        
        if (radio.checked) {
            optionDiv.classList.add('selected');
        }
    });
}

// Load coding question
function loadCodingQuestion(question) {
    const codingContainer = document.getElementById('codingEditor');
    codingContainer.style.display = 'block';
    
    // Set language
    document.getElementById('languageSelector').value = question.language || 'javascript';
    
    // Load existing code
    const existingCode = currentAssessment.answers[question.id - 1] || 
        `// Write your solution here\n\nfunction solution(input) {\n    // Your code here\n}`;
    
    if (currentAssessment.codeEditor) {
        currentAssessment.codeEditor.setValue(existingCode);
        const mode = getModeForLanguage(question.language || 'javascript');
        currentAssessment.codeEditor.setOption('mode', mode);
    }
    
    // Load test cases
    const testCasesContainer = document.getElementById('testCasesContainer');
    testCasesContainer.innerHTML = '';
    
    if (question.testCases && question.testCases.length > 0) {
        question.testCases.forEach((testCase, i) => {
            const testCaseDiv = document.createElement('div');
            testCaseDiv.className = 'test-case';
            testCaseDiv.innerHTML = `
                <strong>Test Case ${i + 1}:</strong>
                <div>Input: <code>${testCase.input}</code></div>
                <div>Expected Output: <code>${testCase.output}</code></div>
            `;
            testCasesContainer.appendChild(testCaseDiv);
        });
    } else {
        testCasesContainer.innerHTML = '<div class="test-case">No test cases provided</div>';
    }
}

// Load written question
function loadWrittenQuestion(question) {
    const writtenContainer = document.getElementById('writtenAnswer');
    writtenContainer.style.display = 'block';
    
    const textarea = document.getElementById('answerTextarea');
    textarea.value = currentAssessment.answers[question.id - 1] || '';
    
    textarea.oninput = () => {
        currentAssessment.answers[question.id - 1] = textarea.value;
        generateQuestionNavigation();
    };
}

// Save current answer
function saveCurrentAnswer() {
    const question = currentAssessment.questions[currentAssessment.currentQuestionIndex];
    if (!question) return;
    
    if (question.type === 'mcq') {
        // Already saved via radio button change
    } else if (question.type === 'coding' && currentAssessment.codeEditor) {
        currentAssessment.answers[question.id - 1] = currentAssessment.codeEditor.getValue();
    } else if (question.type === 'written') {
        // Already saved via textarea input
    }
}

// Update navigation buttons
function updateNavigationButtons() {
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const submitBtn = document.getElementById('submitBtn');
    
    prevBtn.disabled = currentAssessment.currentQuestionIndex === 0;
    nextBtn.disabled = currentAssessment.currentQuestionIndex === currentAssessment.totalQuestions - 1;
    
    if (currentAssessment.assessmentType === 'practice') {
        submitBtn.textContent = 'Submit Practice';
    } else {
        submitBtn.textContent = 'Submit Assessment';
    }
}

// Navigation functions
function previousQuestion() {
    if (currentAssessment.currentQuestionIndex > 0) {
        loadQuestion(currentAssessment.currentQuestionIndex - 1);
    }
}

function nextQuestion() {
    if (currentAssessment.currentQuestionIndex < currentAssessment.totalQuestions - 1) {
        loadQuestion(currentAssessment.currentQuestionIndex + 1);
    }
}

function markForReview() {
    const index = currentAssessment.currentQuestionIndex;
    if (currentAssessment.markedQuestions.has(index)) {
        currentAssessment.markedQuestions.delete(index);
    } else {
        currentAssessment.markedQuestions.add(index);
    }
    generateQuestionNavigation();
}

function clearResponse() {
    const question = currentAssessment.questions[currentAssessment.currentQuestionIndex];
    if (question) {
        delete currentAssessment.answers[question.id - 1];
        
        if (question.type === 'mcq') {
            const radios = document.querySelectorAll(`input[name="question-${question.id}"]`);
            radios.forEach(radio => radio.checked = false);
            
            const options = document.querySelectorAll('.mcq-option.selected');
            options.forEach(opt => opt.classList.remove('selected'));
        } else if (question.type === 'coding' && currentAssessment.codeEditor) {
            currentAssessment.codeEditor.setValue(`// Write your solution here\n\nfunction solution(input) {\n    // Your code here\n}`);
        } else if (question.type === 'written') {
            document.getElementById('answerTextarea').value = '';
        }
        
        generateQuestionNavigation();
    }
}

// Timer functions
function startTimer() {
    currentAssessment.startTime = new Date();
    
    if (currentAssessment.timerInterval) {
        clearInterval(currentAssessment.timerInterval);
    }
    
    currentAssessment.timerInterval = setInterval(() => {
        if (currentAssessment.remainingTime <= 0) {
            clearInterval(currentAssessment.timerInterval);
            autoSubmitAssessment();
            return;
        }
        
        currentAssessment.remainingTime--;
        updateTimerDisplay();
    }, 1000);
    
    updateTimerDisplay();
}

function updateTimerDisplay() {
    const minutes = Math.floor(currentAssessment.remainingTime / 60);
    const seconds = currentAssessment.remainingTime % 60;
    const display = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
    document.getElementById('timerDisplay').textContent = display;
    
    // Change color when time is running low
    if (currentAssessment.remainingTime < 300) { // 5 minutes
        document.getElementById('timerDisplay').style.background = '#dc2626';
    } else if (currentAssessment.remainingTime < 600) { // 10 minutes
        document.getElementById('timerDisplay').style.background = '#f59e0b';
    }
}

// Fullscreen functions
function enterFullscreen() {
    const element = document.documentElement;
    
    if (element.requestFullscreen) {
        element.requestFullscreen();
    } else if (element.mozRequestFullScreen) {
        element.mozRequestFullScreen();
    } else if (element.webkitRequestFullscreen) {
        element.webkitRequestFullscreen();
    } else if (element.msRequestFullscreen) {
        element.msRequestFullscreen();
    }
    
    currentAssessment.isFullscreen = true;
    
    // Prevent exit from fullscreen
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
}

function handleFullscreenChange() {
    const isFullscreen = !!(document.fullscreenElement || 
                           document.webkitFullscreenElement || 
                           document.mozFullScreenElement || 
                           document.msFullscreenElement);
    
    if (!isFullscreen && currentAssessment.isFullscreen) {
        // User tried to exit fullscreen - warn and re-enter
        alert('Full-screen mode is required for assessment. Please stay in full-screen.');
        enterFullscreen();
    }
}

function exitFullscreenAssessment() {
    showConfirmation(
        'Exit Assessment',
        'Are you sure you want to exit the assessment? Your progress will be saved.',
        'Exit',
        () => {
            if (currentAssessment.timerInterval) {
                clearInterval(currentAssessment.timerInterval);
            }
            
            if (document.exitFullscreen) {
                document.exitFullscreen();
            } else if (document.mozCancelFullScreen) {
                document.mozCancelFullScreen();
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            } else if (document.msExitFullscreen) {
                document.msExitFullscreen();
            }
            
            // Return to practice zone
            document.getElementById('assessmentInterface').style.display = 'none';
            document.getElementById('practiceZone').style.display = 'block';
            currentAssessment.isFullscreen = false;
        }
    );
}

// Submission functions
function submitAssessment() {
    const answered = Object.keys(currentAssessment.answers).length;
    const unanswered = currentAssessment.totalQuestions - answered;
    
    let message = 'Are you sure you want to submit the assessment?';
    if (unanswered > 0) {
        message += `\n\nYou have ${unanswered} unanswered question${unanswered > 1 ? 's' : ''}.`;
    }
    
    showConfirmation(
        'Submit Assessment',
        message,
        'Submit',
        () => {
            // Calculate score
            const score = calculateScore();
            
            // Show results
            showResults(score);
            
            // In production, this would send data to backend
            if (currentAssessment.assessmentType === 'assigned') {
                submitToBackend(score);
            }
        }
    );
}

function autoSubmitAssessment() {
    // Calculate score
    const score = calculateScore();
    
    // Show timeout message
    showConfirmation(
        'Time Expired',
        'Your time has expired. The assessment has been auto-submitted.',
        'View Results',
        () => {
            showResults(score);
            
            // In production, this would send data to backend
            if (currentAssessment.assessmentType === 'assigned') {
                submitToBackend(score);
            }
        },
        true // auto-close
    );
}

function calculateScore() {
    let totalMarks = 0;
    let obtainedMarks = 0;
    
    currentAssessment.questions.forEach((question, index) => {
        totalMarks += question.marks || 1;
        
        const answer = currentAssessment.answers[index];
        if (answer !== undefined) {
            if (question.type === 'mcq') {
                const selectedOption = question.options[answer];
                if (selectedOption === question.correctAnswer) {
                    obtainedMarks += question.marks || 1;
                }
            } else if (question.type === 'coding') {
                // For demo, give partial marks for coding questions
                obtainedMarks += Math.floor((question.marks || 10) * 0.7);
            } else if (question.type === 'written') {
                // For demo, give partial marks for written answers
                obtainedMarks += Math.floor((question.marks || 5) * 0.5);
            }
        }
    });
    
    return {
        totalMarks,
        obtainedMarks,
        percentage: totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 100) : 0,
        answered: Object.keys(currentAssessment.answers).length,
        totalQuestions: currentAssessment.totalQuestions
    };
}

function showResults(score) {
    // Clear timer
    if (currentAssessment.timerInterval) {
        clearInterval(currentAssessment.timerInterval);
    }
    
    // Exit fullscreen
    if (document.exitFullscreen) {
        document.exitFullscreen();
    }
    
    // Show results modal
    const resultsHtml = `
        <div style="text-align: center; padding: 30px;">
            <div style="font-size: 48px; margin-bottom: 20px;">📊</div>
            <h2 style="color: #0d8b55; margin-bottom: 15px;">Assessment Completed!</h2>
            <div style="background: #f5f9f7; padding: 20px; border-radius: 10px; margin: 20px 0;">
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; text-align: left;">
                    <div><b>Assessment:</b> ${currentAssessment.title}</div>
                    <div><b>Category:</b> ${currentAssessment.category}</div>
                    <div><b>Questions:</b> ${score.totalQuestions}</div>
                    <div><b>Answered:</b> ${score.answered}</div>
                    <div><b>Total Marks:</b> ${score.totalMarks}</div>
                    <div><b>Your Score:</b> ${score.obtainedMarks}</div>
                </div>
                <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #dfebe4;">
                    <div style="font-size: 32px; font-weight: bold; color: #0d8b55;">${score.percentage}%</div>
                    <div style="color: #647c70; font-size: 14px;">Overall Performance</div>
                </div>
            </div>
            <div style="display: flex; gap: 10px; justify-content: center; margin-top: 25px;">
                <button class="btn btn-outline" onclick="closeModal(); window.location.reload()">Return to Practice</button>
                <button class="btn btn-primary" onclick="reviewAnswers()">Review Answers</button>
            </div>
        </div>
    `;
    
    showModal('Assessment Results', resultsHtml);
}

function reviewAnswers() {
    closeModal();
    // In production, this would show detailed answer review
    alert('Answer review feature will be implemented in the next phase.');
}

function submitToBackend(score) {
    // In production, this would make API call to save results
    console.log('Submitting to backend:', {
        assessmentId: currentAssessment.id,
        score: score,
        answers: currentAssessment.answers,
        duration: currentAssessment.duration * 60 - currentAssessment.remainingTime
    });
}

// Modal functions
function showConfirmation(title, message, confirmText, onConfirm, autoClose = false) {
    document.getElementById('confirmationTitle').textContent = title;
    document.getElementById('confirmationMessage').textContent = message;
    document.getElementById('confirmBtn').textContent = confirmText;
    document.getElementById('confirmBtn').onclick = onConfirm;
    
    const modal = document.getElementById('confirmationModal');
    modal.style.display = 'flex';
    
    if (autoClose) {
        setTimeout(() => {
            onConfirm();
            closeConfirmation();
        }, 3000);
    }
}

function closeConfirmation() {
    document.getElementById('confirmationModal').style.display = 'none';
}



// Load assigned assessments from backend
async function loadAssignedAssessments() {
    try {
        const token = localStorage.getItem('jwt');
        if (!token) return;
        
        const response = await fetch('http://localhost:5000/api/assessments/student', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const assessments = await response.json();
            renderAssignedAssessments(assessments);
        }
    } catch (error) {
        console.error('Failed to load assigned assessments:', error);
    }
}

function renderAssignedAssessments(assessments) {
    const container = document.getElementById('assignedAssessments');
    if (!container) return;
    
    if (!assessments || assessments.length === 0) {
        container.innerHTML = '<div class="empty-state">No assigned assessments</div>';
        return;
    }
    
    container.innerHTML = assessments.map(assessment => `
        <div class="task-item">
            <div class="task-icon">📝</div>
            <div class="task-details">
                <h3>${assessment.task?.title || 'Assessment'}</h3>
                <div class="task-meta">
                    <span>${assessment.task?.type || 'Assessment'}</span>
                    <span>•</span>
                    <span>${assessment.durationMinutes || 30} min</span>
                    <span>•</span>
                    <span class="status ${assessment.status}">${assessment.status}</span>
                </div>
            </div>
            <button class="btn btn-primary" onclick="startAssignedAssessment('${assessment._id}')">
                ${assessment.status === 'in_progress' ? 'Continue' : 'Start'}
            </button>
        </div>
    `).join('');
}

function startAssignedAssessment(assessmentId) {
    // In production, this would load the actual assigned assessment
    currentAssessment.assessmentType = 'assigned';
    currentAssessment.id = assessmentId;
    currentAssessment.title = 'CDC Assigned Assessment';
    currentAssessment.category = 'Assigned Test';
    currentAssessment.round = 'Round 1';
    
    // For demo, load sample questions
    loadSampleQuestions('mock');
    enterAssessmentMode();
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    // Check if we should load assessment from session storage
    const practiceType = sessionStorage.getItem('practiceType');
    if (practiceType) {
        sessionStorage.removeItem('practiceType');
        startPractice(practiceType.toLowerCase());
    }
    
    // Load assigned assessments
    loadAssignedAssessments();
    
    // Initialize CodeMirror
    initializeCodeEditor();
});

// Prevent accidental page reload/navigation during assessment
window.addEventListener('beforeunload', (e) => {
    if (currentAssessment.isFullscreen && currentAssessment.startTime) {
        e.preventDefault();
        e.returnValue = 'Your assessment is in progress. Are you sure you want to leave?';
        return e.returnValue;
    }
});