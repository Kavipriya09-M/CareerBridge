/*
   CDC Malpractice Monitoring Dashboard
   Handles data loading, filtering, and management of malpractice incidents
*/

class MalpracticeDashboard {
    constructor() {
        this.config = {
            apiUrl: 'http://localhost:5000',
            itemsPerPage: 10,
            refreshInterval: 30000, // 30 seconds
            charts: {
                violationTypeChart: null,
                departmentChart: null
            }
        };
        
        this.state = {
            currentPage: 1,
            totalPages: 1,
            totalIncidents: 0,
            filters: {
                status: '',
                violationType: '',
                department: '',
                dateFrom: '',
                dateTo: ''
            },
            incidents: [],
            dashboardStats: null,
            isLoading: false
        };
        
        this.init();
    }
    
    async init() {
        console.log('Malpractice Dashboard initialized');
        
        // Set up event listeners
        this.setupEventListeners();
        
        // Initialize date filters
        this.initializeDateFilters();
        
        // Load initial data
        await this.loadDashboardData();
        
        // Set up auto-refresh
        this.setupAutoRefresh();
    }
    
    // Set up event listeners
    setupEventListeners() {
        // Filter controls
        document.getElementById('applyFilters').addEventListener('click', () => this.applyFilters());
        document.getElementById('resetFilters').addEventListener('click', () => this.resetFilters());
        
        // Refresh buttons
        document.getElementById('refreshBtn').addEventListener('click', () => this.loadDashboardData());
        document.getElementById('refreshTableBtn').addEventListener('click', () => this.loadIncidents());
        
        // Export button
        document.getElementById('exportBtn').addEventListener('click', () => this.exportToCSV());
        
        // Filter inputs (apply on change for some)
        document.getElementById('filterStatus').addEventListener('change', (e) => {
            this.state.filters.status = e.target.value;
            this.loadIncidents();
        });
        
        document.getElementById('filterViolationType').addEventListener('change', (e) => {
            this.state.filters.violationType = e.target.value;
            this.loadIncidents();
        });
        
        document.getElementById('filterDepartment').addEventListener('change', (e) => {
            this.state.filters.department = e.target.value;
            this.loadIncidents();
        });
        
        document.getElementById('filterDateFrom').addEventListener('change', (e) => {
            this.state.filters.dateFrom = e.target.value;
            this.loadIncidents();
        });
        
        document.getElementById('filterDateTo').addEventListener('change', (e) => {
            this.state.filters.dateTo = e.target.value;
            this.loadIncidents();
        });
    }
    
    // Initialize date filters (default to last 7 days)
    initializeDateFilters() {
        const today = new Date();
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(today.getDate() - 7);
        
        const formatDate = (date) => date.toISOString().split('T')[0];
        
        const dateFrom = document.getElementById('filterDateFrom');
        const dateTo = document.getElementById('filterDateTo');
        
        dateFrom.value = formatDate(sevenDaysAgo);
        dateTo.value = formatDate(today);
        
        this.state.filters.dateFrom = dateFrom.value;
        this.state.filters.dateTo = dateTo.value;
    }
    
    // Set up auto-refresh
    setupAutoRefresh() {
        setInterval(() => {
            this.loadDashboardStats();
        }, this.config.refreshInterval);
    }
    
    // Show loading overlay
    showLoading() {
        this.state.isLoading = true;
        document.getElementById('loadingOverlay').style.display = 'flex';
    }
    
    // Hide loading overlay
    hideLoading() {
        this.state.isLoading = false;
        document.getElementById('loadingOverlay').style.display = 'none';
    }
    
    // Load all dashboard data
    async loadDashboardData() {
        this.showLoading();
        
        try {
            await Promise.all([
                this.loadDashboardStats(),
                this.loadIncidents(),
                this.loadFlaggedAssessments()
            ]);
            
            this.updateLastUpdatedTime();
            
        } catch (error) {
            console.error('Failed to load dashboard data:', error);
            this.showError('Failed to load dashboard data. Please try again.');
        } finally {
            this.hideLoading();
        }
    }
    
    // Load dashboard statistics
    async loadDashboardStats() {
        try {
            const token = getToken();
            if (!token) {
                window.location.href = '../index.html';
                return;
            }
            
            const response = await fetch(`${this.config.apiUrl}/api/malpractice/dashboard`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.success) {
                this.state.dashboardStats = data.data;
                this.updateDashboardStats(data.data);
                this.updateCharts(data.data);
            }
            
        } catch (error) {
            console.error('Failed to load dashboard stats:', error);
        }
    }
    
    // Load incidents with pagination
    async loadIncidents(page = 1) {
        try {
            const token = getToken();
            if (!token) return;
            
            this.state.currentPage = page;
            
            // Build query string
            const queryParams = new URLSearchParams({
                page: page,
                limit: this.config.itemsPerPage,
                ...this.state.filters
            });
            
            const response = await fetch(
                `${this.config.apiUrl}/api/malpractice/incidents?${queryParams}`,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );
            
            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.success) {
                this.state.incidents = data.data.incidents;
                this.state.totalPages = data.data.pagination.totalPages;
                this.state.totalIncidents = data.data.pagination.total;
                
                this.renderIncidentsTable();
                this.renderPagination();
            }
            
        } catch (error) {
            console.error('Failed to load incidents:', error);
            this.showError('Failed to load incidents. Please try again.');
        }
    }
    
    // Load flagged assessments
    async loadFlaggedAssessments() {
        try {
            const token = getToken();
            if (!token) return;
            
            const response = await fetch(`${this.config.apiUrl}/api/malpractice/flagged-assessments`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.success) {
                this.renderFlaggedAssessments(data.data);
            }
            
        } catch (error) {
            console.error('Failed to load flagged assessments:', error);
        }
    }
    
    // Update dashboard statistics display
    updateDashboardStats(stats) {
        // Update counts
        document.getElementById('pendingCount').textContent = stats.counts.pending || 0;
        document.getElementById('flaggedCount').textContent = stats.counts.autoFlagged || 0;
        document.getElementById('violationsCount').textContent = stats.counts.total || 0;
        document.getElementById('studentsCount').textContent = stats.recentFlagged?.length || 0;
        
        // Update monitoring since
        const monitoringSince = document.getElementById('monitoringSince');
        if (stats.lastUpdated) {
            const date = new Date(stats.lastUpdated);
            monitoringSince.textContent = date.toLocaleDateString();
        }
    }
    
    // Update last updated time
    updateLastUpdatedTime() {
        const now = new Date();
        const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        document.getElementById('lastUpdatedTime').textContent = `${timeString}`;
    }
    
    // Update charts
    updateCharts(stats) {
        this.updateViolationTypeChart(stats.violationTypes);
        this.updateDepartmentChart(stats.departmentStats);
    }
    
    // Update violation type chart
    updateViolationTypeChart(violationTypes) {
        const ctx = document.getElementById('violationTypeChart').getContext('2d');
        
        // Destroy existing chart if it exists
        if (this.config.charts.violationTypeChart) {
            this.config.charts.violationTypeChart.destroy();
        }
        
        const labels = violationTypes?.map(item => {
            // Convert type codes to readable names
            const typeNames = {
                'FACE_MISMATCH': 'Face Mismatch',
                'MULTIPLE_FACES': 'Multiple Faces',
                'MOBILE_PHONE': 'Mobile Phone',
                'FACE_NOT_VISIBLE': 'Face Not Visible',
                'TAB_SWITCH': 'Tab Switch',
                'UNAUTHORIZED_OBJECT': 'Unauthorized Object'
            };
            return typeNames[item._id] || item._id;
        }) || [];
        
        const data = violationTypes?.map(item => item.count) || [];
        
        this.config.charts.violationTypeChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: [
                        '#f59e0b', // Face Mismatch
                        '#ef4444', // Mobile Phone
                        '#3b82f6', // Multiple Faces
                        '#10b981', // Face Not Visible
                        '#8b5cf6', // Tab Switch
                        '#6b7280'  // Unauthorized Object
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });
    }
    
    // Update department chart
    updateDepartmentChart(departmentStats) {
        const ctx = document.getElementById('departmentChart').getContext('2d');
        
        // Destroy existing chart if it exists
        if (this.config.charts.departmentChart) {
            this.config.charts.departmentChart.destroy();
        }
        
        const labels = departmentStats?.map(item => item.department || 'Unknown') || [];
        const data = departmentStats?.map(item => item.violationCount || 0) || [];
        
        this.config.charts.departmentChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Violations',
                    data: data,
                    backgroundColor: [
                        '#10b981', // CSE
                        '#8b5cf6', // IT
                        '#f59e0b', // AIML
                        '#3b82f6', // ECE
                        '#ef4444', // EEE
                        '#ec4899', // Mechanical
                        '#06b6d4'  // Civil
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });
    }
    
    // Render incidents table
    renderIncidentsTable() {
        const tableBody = document.getElementById('incidentsTableBody');
        
        if (!this.state.incidents || this.state.incidents.length === 0) {
            tableBody.innerHTML = `
                <div class="table-row" style="text-align: center; padding: 40px 20px; grid-column: 1 / -1;">
                    <div style="color: #9ca3af;">
                        <div style="font-size: 40px; margin-bottom: 10px;">📭</div>
                        <p>No incidents found</p>
                        <p style="font-size: 12px; margin-top: 5px;">Try adjusting your filters</p>
                    </div>
                </div>
            `;
            return;
        }
        
        let html = '';
        
        this.state.incidents.forEach(incident => {
            const student = incident.studentId || {};
            const detectedAt = new Date(incident.detectedAt || incident.createdAt);
            const timeString = detectedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const dateString = detectedAt.toLocaleDateString();
            
            // Get violation type badge
            const typeBadge = this.getViolationTypeBadge(incident.violationType);
            
            // Get status badge
            const statusBadge = this.getStatusBadge(incident.status);
            
            html += `
                <div class="table-row" data-incident-id="${incident._id}">
                    <div class="student-info">
                        <div class="student-name">${student.name || incident.studentName || 'Unknown Student'}</div>
                        <div class="student-details">${incident.registerNumber || 'No ID'}</div>
                    </div>
                    <div>
                        <div style="margin-bottom: 5px; font-weight: 500;">${incident.violationDescription || 'No description'}</div>
                        ${typeBadge}
                    </div>
                    <div>
                        ${this.getViolationTypeName(incident.violationType)}
                    </div>
                    <div>
                        ${incident.department || student.department || 'Unknown'}
                    </div>
                    <div>
                        <div>${dateString}</div>
                        <div style="font-size: 12px; color: #6b7280;">${timeString}</div>
                    </div>
                    <div>
                        ${statusBadge}
                    </div>
                    <div class="action-buttons">
                        <button class="btn-small btn-view" onclick="malpracticeDashboard.viewIncident('${incident._id}')">View</button>
                        ${incident.status === 'PENDING_REVIEW' ? `
                            <button class="btn-small btn-flag" onclick="malpracticeDashboard.flagIncident('${incident._id}')">Flag</button>
                            <button class="btn-small btn-resolve" onclick="malpracticeDashboard.resolveIncident('${incident._id}')">Resolve</button>
                        ` : ''}
                    </div>
                </div>
            `;
        });
        
        tableBody.innerHTML = html;
    }
    
    // Render pagination
    renderPagination() {
        const paginationContainer = document.getElementById('paginationContainer');
        
        if (this.state.totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }
        
        let html = '';
        
        // Previous button
        html += `
            <button class="page-btn" ${this.state.currentPage === 1 ? 'disabled' : ''} 
                onclick="malpracticeDashboard.loadIncidents(${this.state.currentPage - 1})">
                ←
            </button>
        `;
        
        // Page numbers
        const maxPagesToShow = 5;
        let startPage = Math.max(1, this.state.currentPage - Math.floor(maxPagesToShow / 2));
        let endPage = Math.min(this.state.totalPages, startPage + maxPagesToShow - 1);
        
        // Adjust start page if we're near the end
        if (endPage - startPage + 1 < maxPagesToShow) {
            startPage = Math.max(1, endPage - maxPagesToShow + 1);
        }
        
        for (let i = startPage; i <= endPage; i++) {
            html += `
                <button class="page-btn ${i === this.state.currentPage ? 'active' : ''}" 
                    onclick="malpracticeDashboard.loadIncidents(${i})">
                    ${i}
                </button>
            `;
        }
        
        // Next button
        html += `
            <button class="page-btn" ${this.state.currentPage === this.state.totalPages ? 'disabled' : ''} 
                onclick="malpracticeDashboard.loadIncidents(${this.state.currentPage + 1})">
                →
            </button>
        `;
        
        paginationContainer.innerHTML = html;
    }
    
    // Render flagged assessments
    renderFlaggedAssessments(assessments) {
        const container = document.getElementById('flaggedAssessmentsContainer');
        
        if (!assessments || assessments.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 30px; grid-column: 1 / -1; color: #9ca3af;">
                    <div style="font-size: 40px; margin-bottom: 10px;">✅</div>
                    <p>No flagged assessments</p>
                    <p style="font-size: 12px; margin-top: 5px;">All assessments are compliant</p>
                </div>
            `;
            return;
        }
        
        let html = '';
        
        assessments.slice(0, 3).forEach(assessment => {
            const violationCount = assessment.violationCount || 0;
            const firstDetection = new Date(assessment.firstDetection);
            const lastDetection = new Date(assessment.lastDetection);
            
            html += `
                <div class="year-card" style="cursor: pointer;" onclick="malpracticeDashboard.viewAssessment('${assessment._id.assessmentId}')">
                    <strong style="color: #dc2626; font-size: 24px;">🚨</strong>
                    <div>
                        <b>${assessment.studentName || 'Unknown Student'}</b>
                        <small>${assessment.department || 'Unknown Dept'}</small>
                        <small style="color: #dc2626; font-weight: 600;">${violationCount} violations</small>
                    </div>
                    <span>→</span>
                </div>
            `;
        });
        
        container.innerHTML = html;
    }
    
    // Get violation type badge
    getViolationTypeBadge(type) {
        const badges = {
            'FACE_MISMATCH': '<span class="violation-type-badge badge-face-mismatch">Face Mismatch</span>',
            'MULTIPLE_FACES': '<span class="violation-type-badge badge-multiple-faces">Multiple Faces</span>',
            'MOBILE_PHONE': '<span class="violation-type-badge badge-mobile-phone">Mobile Phone</span>',
            'FACE_NOT_VISIBLE': '<span class="violation-type-badge badge-face-not-visible">Face Not Visible</span>',
            'TAB_SWITCH': '<span class="violation-type-badge badge-tab-switch">Tab Switch</span>',
            'UNAUTHORIZED_OBJECT': '<span class="violation-type-badge badge-unauthorized-object">Unauthorized Object</span>'
        };
        
        return badges[type] || '<span class="violation-type-badge">Unknown</span>';
    }
    
    // Get violation type name
    getViolationTypeName(type) {
        const names = {
            'FACE_MISMATCH': 'Face Mismatch',
            'MULTIPLE_FACES': 'Multiple Faces',
            'MOBILE_PHONE': 'Mobile Phone',
            'FACE_NOT_VISIBLE': 'Face Not Visible',
            'TAB_SWITCH': 'Tab Switch',
            'UNAUTHORIZED_OBJECT': 'Unauthorized Object'
        };
        
        return names[type] || type;
    }
    
    // Get status badge
    getStatusBadge(status) {
        const badges = {
            'PENDING_REVIEW': '<span class="status-badge status-pending">Pending</span>',
            'UNDER_REVIEW': '<span class="status-badge status-under-review">Under Review</span>',
            'CONFIRMED': '<span class="status-badge status-confirmed">Confirmed</span>',
            'DISMISSED': '<span class="status-badge status-dismissed">Dismissed</span>',
            'ESCALATED': '<span class="status-badge status-escalated">Escalated</span>'
        };
        
        return badges[status] || '<span class="status-badge">Unknown</span>';
    }
    
    // Apply filters
    applyFilters() {
        this.state.filters = {
            status: document.getElementById('filterStatus').value,
            violationType: document.getElementById('filterViolationType').value,
            department: document.getElementById('filterDepartment').value,
            dateFrom: document.getElementById('filterDateFrom').value,
            dateTo: document.getElementById('filterDateTo').value
        };
        
        this.loadIncidents(1);
    }
    
    // Reset filters
    resetFilters() {
        document.getElementById('filterStatus').value = '';
        document.getElementById('filterViolationType').value = '';
        document.getElementById('filterDepartment').value = '';
        
        // Reset dates to last 7 days
        const today = new Date();
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(today.getDate() - 7);
        
        const formatDate = (date) => date.toISOString().split('T')[0];
        
        document.getElementById('filterDateFrom').value = formatDate(sevenDaysAgo);
        document.getElementById('filterDateTo').value = formatDate(today);
        
        this.applyFilters();
    }
    
    // View incident details
    async viewIncident(incidentId) {
        try {
            this.showLoading();
            
            const token = getToken();
            if (!token) return;
            
            const response = await fetch(`${this.config.apiUrl}/api/malpractice/incident/${incidentId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            
            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.success) {
                this.showIncidentModal(data.data);
            }
            
        } catch (error) {
            console.error('Failed to load incident details:', error);
            this.showError('Failed to load incident details.');
        } finally {
            this.hideLoading();
        }
    }
    
    // Show incident modal
    showIncidentModal(incident) {
        const modal = document.getElementById('incidentModal');
        const modalTitle = document.getElementById('modalTitle');
        const modalContent = document.getElementById('modalContent');
        
        const student = incident.studentId || {};
        const detectedAt = new Date(incident.detectedAt || incident.createdAt);
        
        let evidenceHtml = '';
        if (incident.detectionData?.imageEvidence) {
            evidenceHtml = `
                <div style="margin-top: 15px;">
                    <h4 style="margin-bottom: 10px;">Evidence:</h4>
                    <img src="${incident.detectionData.imageEvidence}" alt="Evidence" class="evidence-image">
                </div>
            `;
        }
        
        let reviewInfo = '';
        if (incident.reviewedBy) {
            const reviewedAt = new Date(incident.reviewedAt);
            reviewInfo = `
                <div style="margin-top: 15px; padding: 15px; background: #f9fafb; border-radius: 8px;">
                    <h4 style="margin-bottom: 10px;">Review Information</h4>
                    <p><strong>Reviewed By:</strong> ${incident.reviewedBy?.name || 'Unknown'}</p>
                    <p><strong>Reviewed At:</strong> ${reviewedAt.toLocaleString()}</p>
                    <p><strong>Comments:</strong> ${incident.reviewerComments || 'No comments'}</p>
                </div>
            `;
        }
        
        modalTitle.textContent = `Incident: ${this.getViolationTypeName(incident.violationType)}`;
        
        modalContent.innerHTML = `
            <div style="margin-bottom: 20px;">
                <h3 style="margin-bottom: 15px;">Student Information</h3>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                    <div>
                        <p><strong>Name:</strong> ${student.name || incident.studentName || 'Unknown'}</p>
                        <p><strong>Register Number:</strong> ${incident.registerNumber || 'Unknown'}</p>
                        <p><strong>Department:</strong> ${incident.department || student.department || 'Unknown'}</p>
                    </div>
                    <div>
                        <p><strong>Assessment:</strong> ${incident.assessmentName || 'Unknown Assessment'}</p>
                        <p><strong>Detected At:</strong> ${detectedAt.toLocaleString()}</p>
                        <p><strong>Status:</strong> ${this.getStatusBadge(incident.status)}</p>
                    </div>
                </div>
            </div>
            
            <div style="margin-bottom: 20px;">
                <h3 style="margin-bottom: 15px;">Violation Details</h3>
                <div style="padding: 15px; background: #fef2f2; border-radius: 8px; border-left: 4px solid #ef4444;">
                    <p><strong>Type:</strong> ${this.getViolationTypeName(incident.violationType)}</p>
                    <p><strong>Description:</strong> ${incident.violationDescription || 'No description'}</p>
                    <p><strong>Warning Level:</strong> ${incident.warningLevel || 'MEDIUM'}</p>
                    ${incident.autoFlagged ? '<p><strong>⚠️ Auto-Flagged:</strong> Yes</p>' : ''}
                </div>
            </div>
            
            ${evidenceHtml}
            ${reviewInfo}
            
            <div style="margin-top: 25px; display: flex; gap: 10px; justify-content: flex-end;">
                ${incident.status === 'PENDING_REVIEW' || incident.status === 'UNDER_REVIEW' ? `
                    <button class="btn btn-primary" onclick="malpracticeDashboard.updateIncidentStatus('${incident._id}', 'CONFIRMED')">Confirm Violation</button>
                    <button class="btn btn-outline" onclick="malpracticeDashboard.updateIncidentStatus('${incident._id}', 'DISMISSED')">Dismiss</button>
                    <button class="btn btn-outline" onclick="malpracticeDashboard.updateIncidentStatus('${incident._id}', 'ESCALATED')">Escalate</button>
                ` : ''}
                <button class="btn btn-outline" onclick="closeModal()">Close</button>
            </div>
        `;
        
        modal.style.display = 'flex';
    }
    
    // Update incident status
    async updateIncidentStatus(incidentId, action) {
        try {
            const comments = prompt(`Enter comments for ${action.toLowerCase()} action:`);
            if (comments === null) return; // User cancelled
            
            const token = getToken();
            if (!token) return;
            
            const response = await fetch(`${this.config.apiUrl}/api/malpractice/${incidentId}/review`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    action: action,
                    comments: comments || ''
                })
            });
            
            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.success) {
                this.showSuccess(`Incident ${action.toLowerCase()} successfully`);
                closeModal();
                this.loadDashboardData();
            }
            
        } catch (error) {
            console.error('Failed to update incident status:', error);
            this.showError('Failed to update incident status.');
        }
    }
    
    // Flag incident (shortcut for marking as confirmed)
    async flagIncident(incidentId) {
        await this.updateIncidentStatus(incidentId, 'CONFIRMED');
    }
    
    // Resolve incident (shortcut for marking as dismissed)
    async resolveIncident(incidentId) {
        await this.updateIncidentStatus(incidentId, 'DISMISSED');
    }
    
    // View assessment details
    async viewAssessment(assessmentId) {
        // This would open a detailed assessment view
        alert(`Viewing assessment ${assessmentId}. This feature would show all violations for this assessment.`);
    }
    
    // Export to CSV
    async exportToCSV() {
        try {
            const token = getToken();
            if (!token) return;
            
            // Build query string for export
            const queryParams = new URLSearchParams({
                export: 'csv',
                ...this.state.filters
            });
            
            const response = await fetch(
                `${this.config.apiUrl}/api/malpractice/export?${queryParams}`,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );
            
            if (!response.ok) {
                throw new Error(`API error: ${response.status}`);
            }
            
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `malpractice-export-${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            this.showSuccess('Export started successfully');
            
        } catch (error) {
            console.error('Failed to export data:', error);
            this.showError('Failed to export data.');
        }
    }
    
    // View all flagged assessments
    viewAllFlagged() {
        // Apply filter to show only flagged assessments
        document.getElementById('filterStatus').value = 'UNDER_REVIEW';
        this.applyFilters();
        
        // Scroll to incidents table
        document.getElementById('incidentsTableBody').scrollIntoView({ behavior: 'smooth' });
    }
    
    // Show success message
    showSuccess(message) {
        alert(`✅ ${message}`);
    }
    
    // Show error message
    showError(message) {
        alert(`❌ ${message}`);
    }
}

// Global functions for HTML event handlers
function closeModal() {
    document.getElementById('incidentModal').style.display = 'none';
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.malpracticeDashboard = new MalpracticeDashboard();
});

// Export for use
window.MalpracticeDashboard = MalpracticeDashboard;