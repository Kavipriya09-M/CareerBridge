// cdc-reports.js - CDC Reports Dashboard functionality

// Global variables
let currentUser = null;
let assessmentsData = [];
let studentsData = [];
let companiesData = [];
let currentFilters = {};
let currentPage = 1;
const pageSize = 20;
let totalPages = 1;

// Initialize reports page
document.addEventListener('DOMContentLoaded', async function() {
    try {
        // Check authentication
        const token = localStorage.getItem('token');
        if (!token) {
            window.location.href = '../login.html';
            return;
        }

        // Load user data
        await loadUserData();
        
        // Load initial data
        await loadOverviewStats();
        await loadAssessments();
        await loadCompanies();
        
        // Setup date pickers
        setupDatePickers();
        
        console.log('Reports dashboard initialized successfully');
        
    } catch (error) {
        console.error('Initialization error:', error);
        showError('Failed to initialize reports dashboard');
    }
});

// Load user data
async function loadUserData() {
    try {
        const token = localStorage.getItem('token');
        if (!token) return;
        
        // You would typically make an API call here
        // For demo, simulate user data
        currentUser = {
            id: 'cdc_admin_001',
            name: 'CDC Admin',
            role: 'cdc',
            email: 'cdc@university.edu'
        };
    } catch (error) {
        console.error('Failed to load user data:', error);
    }
}

// Switch report tabs
function switchReportTab(tabId) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // Remove active class from all tabs
    document.querySelectorAll('.report-tab').forEach(tabBtn => {
        tabBtn.classList.remove('active');
    });
    
    // Show selected tab
    const tabElement = document.getElementById(tabId + 'Tab');
    if (tabElement) {
        tabElement.classList.add('active');
    }
    
    // Mark selected tab button as active
    const tabButtons = document.querySelectorAll('.report-tab');
    tabButtons.forEach(btn => {
        if (btn.textContent.includes(tabId.charAt(0).toUpperCase() + tabId.slice(1)) || 
            btn.onclick.toString().includes(tabId)) {
            btn.classList.add('active');
        }
    });
    
    // Load data for the selected tab
    switch(tabId) {
        case 'assessment':
            loadAssessmentReports();
            break;
        case 'student':
            loadStudentReports();
            break;
        case 'company':
            loadCompanyReports();
            break;
        case 'performance':
            loadPerformanceAnalytics();
            break;
    }
}

// Load overview statistics
async function loadOverviewStats() {
    try {
        const startDate = document.getElementById('overviewStartDate')?.value;
        const endDate = document.getElementById('overviewEndDate')?.value;
        
        // Show loading
        const statsGrid = document.getElementById('overviewStats');
        statsGrid.innerHTML = `
            <div class="loading-spinner" style="grid-column: 1 / -1;">
                <i class="fas fa-spinner"></i>
                <p>Loading statistics...</p>
            </div>
        `;
        
        // Fetch statistics from API
        const response = await fetch('/api/results/stats', {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch statistics');
        }
        
        const data = await response.json();
        
        // Update statistics
        statsGrid.innerHTML = `
            <div class="stat-card">
                <div class="stat-value">${data.totalStudents || 0}</div>
                <div class="stat-label">Total Students</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${data.activeAssessments || 0}</div>
                <div class="stat-label">Active Assessments</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${data.completedSubmissions || 0}</div>
                <div class="stat-label">Completed Submissions</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${data.averageScore || 0}%</div>
                <div class="stat-label">Average Score</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${data.studentsPassed || 0}</div>
                <div class="stat-label">Students Passed</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${data.studentsFailed || 0}</div>
                <div class="stat-label">Students Failed</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${data.malpracticeCases || 0}</div>
                <div class="stat-label">Malpractice Cases</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${data.companyDrives || 0}</div>
                <div class="stat-label">Company Drives</div>
            </div>
        `;
        
    } catch (error) {
        console.error('Failed to load overview stats:', error);
        showError('Failed to load statistics');
    }
}

// Load assessments data
async function loadAssessments() {
    try {
        const response = await fetch('/api/results', {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch assessments');
        }
        
        const data = await response.json();
        assessmentsData = data.results || [];
        
        // Populate assessment filter
        const assessmentFilter = document.getElementById('assessmentFilter');
        if (assessmentFilter) {
            assessmentFilter.innerHTML = '<option value="all">All Assessments</option>';
            
            const uniqueAssessments = [...new Set(assessmentsData.map(a => a.assessment?.title).filter(Boolean))];
            uniqueAssessments.forEach(title => {
                const option = document.createElement('option');
                option.value = title;
                option.textContent = title;
                assessmentFilter.appendChild(option);
            });
        }
        
        return assessmentsData;
        
    } catch (error) {
        console.error('Failed to load assessments:', error);
        return [];
    }
}

// Load companies data
async function loadCompanies() {
    try {
        const response = await fetch('/api/companies', {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch companies');
        }
        
        companiesData = await response.json();
        
        // Populate company filters
        const companyFilter = document.getElementById('companyFilter');
        const reportCompanyFilter = document.getElementById('reportCompanyFilter');
        
        if (companyFilter) {
            companyFilter.innerHTML = '<option value="all">All Companies</option>';
            companiesData.forEach(company => {
                const option = document.createElement('option');
                option.value = company._id;
                option.textContent = company.name;
                companyFilter.appendChild(option);
            });
        }
        
        if (reportCompanyFilter) {
            reportCompanyFilter.innerHTML = '<option value="all">All Companies</option>';
            companiesData.forEach(company => {
                const option = document.createElement('option');
                option.value = company._id;
                option.textContent = company.name;
                reportCompanyFilter.appendChild(option);
            });
        }
        
        return companiesData;
        
    } catch (error) {
        console.error('Failed to load companies:', error);
        return [];
    }
}

// Load assessment reports
async function loadAssessmentReports(filters = {}) {
    try {
        const tableBody = document.getElementById('assessmentTableBody');
        if (!tableBody) return;
        
        tableBody.innerHTML = `
            <tr>
                <td colspan="14" class="loading-spinner">
                    <i class="fas fa-spinner"></i>
                    <p>Loading assessment reports...</p>
                </td>
            </tr>
        `;
        
        // Build query parameters
        const params = new URLSearchParams();
        if (filters.assessment && filters.assessment !== 'all') {
            params.append('assessmentId', filters.assessment);
        }
        if (filters.company && filters.company !== 'all') {
            params.append('companyId', filters.company);
        }
        if (filters.status && filters.status !== 'all') {
            params.append('status', filters.status);
        }
        if (filters.dateFrom) {
            params.append('startDate', filters.dateFrom);
        }
        if (filters.dateTo) {
            params.append('endDate', filters.dateTo);
        }
        if (filters.search) {
            params.append('search', filters.search);
        }
        params.append('page', currentPage);
        params.append('limit', pageSize);
        
        // Fetch data
        const response = await fetch(`/api/results?${params.toString()}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch assessment reports');
        }
        
        const data = await response.json();
        totalPages = data.totalPages || 1;
        
        // Update table
        updateAssessmentTable(data.results || []);
        
        // Update pagination
        updatePagination();
        
        // Update chart
        updateAssessmentChart(data.results || []);
        
    } catch (error) {
        console.error('Failed to load assessment reports:', error);
        showError('Failed to load assessment reports');
    }
}

// Update assessment table
function updateAssessmentTable(results) {
    const tableBody = document.getElementById('assessmentTableBody');
    if (!tableBody) return;
    
    if (results.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="14" class="empty-state">
                    <i class="fas fa-clipboard"></i>
                    <p>No assessment results found</p>
                </td>
            </tr>
        `;
        return;
    }
    
    let html = '';
    
    results.forEach(result => {
        const student = result.student || {};
        const assessment = result.assessment || {};
        const company = result.company || {};
        
        const statusClass = getStatusClass(result.finalStatus);
        const statusText = getStatusText(result.finalStatus);
        
        const percentage = result.overallScore ? Math.round(result.overallScore) : 0;
        
        html += `
            <tr>
                <td>${student.name || 'N/A'}</td>
                <td>${student.studentId || 'N/A'}</td>
                <td>${student.department || 'N/A'}</td>
                <td>${student.academicYear || 'N/A'}</td>
                <td>${assessment.title || 'N/A'}</td>
                <td>${assessment.type || 'N/A'}</td>
                <td>${company.name || 'N/A'}</td>
                <td>${result.totalRounds || 1}</td>
                <td>${result.totalPoints || 0}</td>
                <td>${result.overallScore || 0}</td>
                <td>${percentage}%</td>
                <td>${result.endTime ? new Date(result.endTime).toLocaleDateString() : 'N/A'}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>
                    <button class="btn btn-sm btn-outline" onclick="viewAssessmentDetail('${result._id}')">
                        <i class="fas fa-eye"></i> View
                    </button>
                </td>
            </tr>
        `;
    });
    
    tableBody.innerHTML = html;
}

// Filter assessment reports
function filterAssessmentReports() {
    const filters = {
        assessment: document.getElementById('assessmentFilter')?.value || 'all',
        company: document.getElementById('companyFilter')?.value || 'all',
        status: document.getElementById('statusFilter')?.value || 'all',
        dateFrom: document.getElementById('dateFromFilter')?.value,
        dateTo: document.getElementById('dateToFilter')?.value,
        search: document.getElementById('assessmentSearch')?.value
    };
    
    currentFilters = filters;
    currentPage = 1;
    
    loadAssessmentReports(filters);
}

// Update assessment chart
function updateAssessmentChart(results) {
    const chartContainer = document.getElementById('assessmentChart');
    if (!chartContainer) return;
    
    if (results.length === 0) {
        chartContainer.innerHTML = `
            <div class="empty-state" style="padding: 20px;">
                <i class="fas fa-chart-line"></i>
                <p>No data available for chart</p>
            </div>
        `;
        return;
    }
    
    // Group by status
    const statusCounts = {
        'Passed': 0,
        'Failed': 0,
        'In Progress': 0,
        'Not Started': 0
    };
    
    results.forEach(result => {
        const status = getStatusText(result.finalStatus);
        if (statusCounts[status] !== undefined) {
            statusCounts[status]++;
        }
    });
    
    // Create chart using Chart.js
    chartContainer.innerHTML = '<canvas id="assessmentStatusChart"></canvas>';
    
    setTimeout(() => {
        const ctx = document.getElementById('assessmentStatusChart').getContext('2d');
        new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(statusCounts),
                datasets: [{
                    data: Object.values(statusCounts),
                    backgroundColor: [
                        '#d4edda',  // Passed - green
                        '#f8d7da',  // Failed - red
                        '#cce5ff',  // In Progress - blue
                        '#f0f0f0'   // Not Started - gray
                    ],
                    borderColor: '#ffffff',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right'
                    },
                    title: {
                        display: true,
                        text: 'Assessment Status Distribution'
                    }
                }
            }
        });
    }, 100);
}

// Load student reports
async function loadStudentReports() {
    try {
        const content = document.getElementById('studentReportsContent');
        if (!content) return;
        
        content.innerHTML = `
            <div class="loading-spinner">
                <i class="fas fa-spinner"></i>
                <p>Loading student reports...</p>
            </div>
        `;
        
        // Fetch students data
        const response = await fetch('/api/auth/users/students', {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch students');
        }
        
        studentsData = await response.json();
        
        // Update UI
        updateStudentReports(studentsData);
        
        // Populate department filter
        const deptFilter = document.getElementById('studentDeptFilter');
        if (deptFilter) {
            deptFilter.innerHTML = '<option value="all">All Departments</option>';
            
            const uniqueDepts = [...new Set(studentsData.map(s => s.department).filter(Boolean))];
            uniqueDepts.forEach(dept => {
                const option = document.createElement('option');
                option.value = dept;
                option.textContent = dept;
                deptFilter.appendChild(option);
            });
        }
        
    } catch (error) {
        console.error('Failed to load student reports:', error);
        content.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Failed to load student reports</p>
            </div>
        `;
    }
}

// Update student reports display
function updateStudentReports(students) {
    const content = document.getElementById('studentReportsContent');
    if (!content) return;
    
    if (students.length === 0) {
        content.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-users"></i>
                <p>No student data found</p>
            </div>
        `;
        return;
    }
    
    let html = '<div class="student-grid">';
    
    students.forEach(student => {
        const performance = student.performance || {};
        
        html += `
            <div class="student-card">
                <div class="student-header">
                    <div class="student-avatar">${student.name?.charAt(0) || 'S'}</div>
                    <div>
                        <h4>${student.name || 'N/A'}</h4>
                        <p>${student.studentId || 'N/A'} • ${student.department || 'N/A'}</p>
                    </div>
                </div>
                <div class="student-stats">
                    <div class="stat-item">
                        <span class="stat-label">CGPA</span>
                        <span class="stat-value">${student.cgpa || 'N/A'}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Assessments</span>
                        <span class="stat-value">${performance.totalAssessments || 0}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Avg Score</span>
                        <span class="stat-value">${performance.averageScore || 0}%</span>
                    </div>
                </div>
                <div class="student-actions">
                    <button class="btn btn-sm btn-outline" onclick="viewStudentDetail('${student._id}')">
                        <i class="fas fa-chart-line"></i> View Performance
                    </button>
                    <button class="btn btn-sm btn-primary" onclick="generateStudentReport('${student._id}')">
                        <i class="fas fa-file-pdf"></i> Generate Report
                    </button>
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    content.innerHTML = html;
}

// Load company reports
async function loadCompanyReports() {
    const content = document.getElementById('companyReportContent');
    if (!content) return;
    
    content.innerHTML = `
        <div class="loading-spinner">
            <i class="fas fa-spinner"></i>
            <p>Loading company reports...</p>
        </div>
    `;
    
    // This would fetch company-specific data
    setTimeout(() => {
        content.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-building"></i>
                <p>Company reports feature coming soon</p>
            </div>
        `;
    }, 1000);
}

// Load performance analytics
async function loadPerformanceAnalytics() {
    // This would load performance charts and analytics
    // For now, show placeholder
    console.log('Loading performance analytics...');
}

// View student detail
async function viewStudentDetail(studentId) {
    try {
        const modal = document.getElementById('studentDetailModal');
        const content = document.getElementById('studentDetailContent');
        
        if (!modal || !content) return;
        
        content.innerHTML = `
            <div class="loading-spinner">
                <i class="fas fa-spinner"></i>
                <p>Loading student details...</p>
            </div>
        `;
        
        modal.style.display = 'flex';
        
        // Fetch student details and performance
        const [studentResponse, performanceResponse] = await Promise.all([
            fetch(`/api/auth/users/${studentId}`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            }),
            fetch(`/api/results/student/${studentId}`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            })
        ]);
        
        if (!studentResponse.ok || !performanceResponse.ok) {
            throw new Error('Failed to fetch student data');
        }
        
        const student = await studentResponse.json();
        const performance = await performanceResponse.json();
        
        // Update modal content
        content.innerHTML = `
            <h2>${student.name || 'N/A'}</h2>
            <div class="student-info-grid">
                <div class="info-item">
                    <span class="info-label">Register Number</span>
                    <span class="info-value">${student.studentId || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Department</span>
                    <span class="info-value">${student.department || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Academic Year</span>
                    <span class="info-value">${student.academicYear || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">CGPA</span>
                    <span class="info-value">${student.cgpa || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Email</span>
                    <span class="info-value">${student.email || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Phone</span>
                    <span class="info-value">${student.phone || 'N/A'}</span>
                </div>
            </div>
            
            <h3 style="margin-top: 30px;">Performance Statistics</h3>
            <div class="stats-grid" style="margin-top: 15px;">
                <div class="stat-card">
                    <div class="stat-value">${performance.statistics?.totalAssessments || 0}</div>
                    <div class="stat-label">Total Assessments</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${performance.statistics?.completedAssessments || 0}</div>
                    <div class="stat-label">Completed</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${performance.statistics?.averageScore || 0}%</div>
                    <div class="stat-label">Average Score</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${performance.statistics?.bestScore || 0}%</div>
                    <div class="stat-label">Best Score</div>
                </div>
            </div>
            
            <h3 style="margin-top: 30px;">Recent Assessments</h3>
            ${performance.results && performance.results.length > 0 ? `
                <table class="reports-table" style="margin-top: 15px;">
                    <thead>
                        <tr>
                            <th>Assessment</th>
                            <th>Date</th>
                            <th>Score</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${performance.results.slice(0, 5).map(result => `
                            <tr>
                                <td>${result.assessment?.title || 'N/A'}</td>
                                <td>${result.endTime ? new Date(result.endTime).toLocaleDateString() : 'N/A'}</td>
                                <td>${result.overallScore || 0}%</td>
                                <td><span class="status-badge ${getStatusClass(result.finalStatus)}">${getStatusText(result.finalStatus)}</span></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            ` : '<p>No assessment data available</p>'}
            
            <div style="margin-top: 30px; display: flex; gap: 10px;">
                <button class="btn btn-primary" onclick="generateStudentReport('${studentId}')">
                    <i class="fas fa-file-pdf"></i> Generate Full Report
                </button>
                <button class="btn btn-outline" onclick="closeStudentDetail()">
                    Close
                </button>
            </div>
        `;
        
    } catch (error) {
        console.error('Failed to load student detail:', error);
        document.getElementById('studentDetailContent').innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Failed to load student details</p>
                <button class="btn btn-outline" onclick="closeStudentDetail()" style="margin-top: 15px;">
                    Close
                </button>
            </div>
        `;
    }
}

// View assessment detail
async function viewAssessmentDetail(resultId) {
    try {
        const modal = document.getElementById('assessmentDetailModal');
        const content = document.getElementById('assessmentDetailContent');
        
        if (!modal || !content) return;
        
        content.innerHTML = `
            <div class="loading-spinner">
                <i class="fas fa-spinner"></i>
                <p>Loading assessment details...</p>
            </div>
        `;
        
        modal.style.display = 'flex';
        
        // Fetch assessment result details
        const response = await fetch(`/api/results/${resultId}`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch assessment details');
        }
        
        const result = await response.json();
        const student = result.student || {};
        const assessment = result.assessment || {};
        
        // Build detailed view
        let html = `
            <h2>Assessment Results</h2>
            <div class="student-info-grid">
                <div class="info-item">
                    <span class="info-label">Student Name</span>
                    <span class="info-value">${student.name || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Register Number</span>
                    <span class="info-value">${student.studentId || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Department</span>
                    <span class="info-value">${student.department || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Assessment</span>
                    <span class="info-value">${assessment.title || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Type</span>
                    <span class="info-value">${assessment.type || 'N/A'}</span>
                </div>
                <div class="info-item">
                    <span class="info-label">Status</span>
                    <span class="info-value"><span class="status-badge ${getStatusClass(result.finalStatus)}">${getStatusText(result.finalStatus)}</span></span>
                </div>
            </div>
            
            <h3 style="margin-top: 30px;">Overall Performance</h3>
            <div class="stats-grid" style="margin-top: 15px;">
                <div class="stat-card">
                    <div class="stat-value">${result.overallScore || 0}%</div>
                    <div class="stat-label">Overall Score</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${result.roundsCompleted || 0}/${result.totalRounds || 0}</div>
                    <div class="stat-label">Rounds Completed</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${result.roundsPassed || 0}</div>
                    <div class="stat-label">Rounds Passed</div>
                </div>
                <div class="stat-card">
                    <div class="stat-value">${result.totalDuration || 0} min</div>
                    <div class="stat-label">Time Taken</div>
                </div>
            </div>
        `;
        
        // Add round-wise results if available
        if (result.roundResults && result.roundResults.length > 0) {
            html += `
                <h3 style="margin-top: 30px;">Round-wise Results</h3>
                <div style="margin-top: 15px;">
                    ${result.roundResults.map((round, index) => `
                        <div class="round-result" style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-bottom: 10px;">
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <h4>Round ${index + 1}: ${round.roundName || 'N/A'}</h4>
                                <span class="status-badge ${round.isPassed ? 'status-passed' : 'status-failed'}">
                                    ${round.isPassed ? 'Passed' : 'Failed'}
                                </span>
                            </div>
                            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 10px;">
                                <div>
                                    <small>Score</small>
                                    <div><strong>${round.score || 0}/${round.totalPoints || 0}</strong></div>
                                </div>
                                <div>
                                    <small>Attempted</small>
                                    <div><strong>${round.questionsAttempted || 0}/${round.totalQuestions || 0}</strong></div>
                                </div>
                                <div>
                                    <small>Correct</small>
                                    <div><strong>${round.correctAnswers || 0}</strong></div>
                                </div>
                                <div>
                                    <small>Time</small>
                                    <div><strong>${round.timeTaken || 0} min</strong></div>
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        
        // Add feedback if available
        if (result.feedback) {
            html += `
                <h3 style="margin-top: 30px;">Feedback</h3>
                <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 15px;">
                    <p>${result.feedback}</p>
                </div>
            `;
        }
        
        // Add action buttons
        html += `
            <div style="margin-top: 30px; display: flex; gap: 10px;">
                <button class="btn btn-primary" onclick="printAssessmentResult('${resultId}')">
                    <i class="fas fa-print"></i> Print Result
                </button>
                <button class="btn btn-outline" onclick="closeAssessmentDetail()">
                    Close
                </button>
            </div>
        `;
        
        content.innerHTML = html;
        
    } catch (error) {
        console.error('Failed to load assessment detail:', error);
        content.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-triangle"></i>
                <p>Failed to load assessment details</p>
                <button class="btn btn-outline" onclick="closeAssessmentDetail()" style="margin-top: 15px;">
                    Close
                </button>
            </div>
        `;
    }
}

// Export functions
async function exportAssessmentCSV() {
    try {
        const response = await fetch('/api/results/export', {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        
        if (!response.ok) {
            throw new Error('Failed to export CSV');
        }
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'assessment_results.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        showSuccess('CSV exported successfully');
        
    } catch (error) {
        console.error('Failed to export CSV:', error);
        showError('Failed to export CSV');
    }
}

async function exportAssessmentExcel() {
    showInfo('Excel export feature coming soon');
}

function printAssessmentReport() {
    window.print();
}

function generateStudentReport(studentId) {
    showInfo(`Generating report for student ${studentId}...`);
    // Implement report generation logic here
}

// Pagination functions
function updatePagination() {
    const pagination = document.getElementById('assessmentPagination');
    if (!pagination) return;
    
    let html = '';
    
    // Previous button
    html += `
        <button class="pagination-btn ${currentPage === 1 ? 'disabled' : ''}" 
                onclick="changePage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>
            ← Previous
        </button>
    `;
    
    // Page numbers
    const startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, currentPage + 2);
    
    for (let i = startPage; i <= endPage; i++) {
        html += `
            <button class="pagination-btn ${i === currentPage ? 'active' : ''}" 
                    onclick="changePage(${i})">
                ${i}
            </button>
        `;
    }
    
    // Next button
    html += `
        <button class="pagination-btn ${currentPage === totalPages ? 'disabled' : ''}" 
                onclick="changePage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>
            Next →
        </button>
    `;
    
    pagination.innerHTML = html;
}

function changePage(page) {
    if (page < 1 || page > totalPages || page === currentPage) return;
    
    currentPage = page;
    loadAssessmentReports(currentFilters);
}

// Utility functions
function getStatusClass(status) {
    switch(status) {
        case 'qualified':
        case 'selected':
        case 'completed':
            return 'status-passed';
        case 'disqualified':
        case 'failed':
            return 'status-failed';
        case 'in_progress':
            return 'status-in_progress';
        default:
            return 'status-not_started';
    }
}

function getStatusText(status) {
    switch(status) {
        case 'qualified':
        case 'selected':
            return 'Passed';
        case 'disqualified':
            return 'Failed';
        case 'in_progress':
            return 'In Progress';
        case 'completed':
            return 'Completed';
        default:
            return 'Not Started';
    }
}

function setupDatePickers() {
    const today = new Date().toISOString().split('T')[0];
    const lastMonth = new Date();
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    const lastMonthStr = lastMonth.toISOString().split('T')[0];
    
    // Set default dates for filters
    const dateInputs = document.querySelectorAll('input[type="date"]');
    dateInputs.forEach(input => {
        if (input.id.includes('Start') || input.id.includes('From')) {
            input.value = lastMonthStr;
        } else if (input.id.includes('End') || input.id.includes('To')) {
            input.value = today;
        }
    });
}

function closeStudentDetail() {
    document.getElementById('studentDetailModal').style.display = 'none';
}

function closeAssessmentDetail() {
    document.getElementById('assessmentDetailModal').style.display = 'none';
}

function showError(message) {
    alert('Error: ' + message);
}

function showSuccess(message) {
    alert('Success: ' + message);
}

function showInfo(message) {
    alert('Info: ' + message);
}

// Initialize when page loads
window.addEventListener('load', () => {
    if (document.readyState === 'complete') {
        document.dispatchEvent(new Event('DOMContentLoaded'));
    }
});