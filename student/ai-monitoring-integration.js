/* 
   AI-Based Exam Monitoring Integration for CareerBridge
   This module integrates the ExamMonitoring class with the existing assessment.js
*/

// Import the ExamMonitoring class (it should be loaded before this script)
// <script src="../exam-monitoring.js"></script>

class AIMonitoringIntegration {
    constructor() {
        this.examMonitoring = null;
        this.isIntegrated = false;
        this.assessmentData = null;
        this.config = {
            enableFaceVerification: true,
            enableMobileDetection: true,
            enableMultipleFaceDetection: true,
            enableAutoFlagging: true,
            apiUrl: 'http://localhost:5000'
        };
    }
    
    // Initialize AI monitoring with existing assessment context
    async initialize(assessmentContext) {
        if (this.isIntegrated) {
            console.warn('AI Monitoring already initialized');
            return true;
        }
        
        try {
            this.assessmentData = assessmentContext;
            
            // Extract assessment ID
            const assessmentId = assessmentContext.assessmentId || assessmentContext.taskId;
            if (!assessmentId) {
                console.error('No assessment ID provided');
                return false;
            }
            
            // Create ExamMonitoring instance
            this.examMonitoring = new ExamMonitoring({
                apiUrl: this.config.apiUrl,
                verificationInterval: assessmentContext.monitoringInterval || 5000,
                maxWarnings: assessmentContext.maxWarnings || 5
            });
            
            console.log('AI Monitoring initialized for assessment:', assessmentId);
            
            // Listen for assessment events
            this.setupEventListeners();
            
            this.isIntegrated = true;
            return true;
            
        } catch (error) {
            console.error('Failed to initialize AI Monitoring:', error);
            return false;
        }
    }
    
    // Start AI-based monitoring
    async startMonitoring() {
        if (!this.isIntegrated || !this.examMonitoring) {
            console.error('AI Monitoring not initialized');
            return false;
        }
        
        try {
            const assessmentId = this.assessmentData.assessmentId || this.assessmentData.taskId;
            await this.examMonitoring.startMonitoring(assessmentId);
            
            console.log('AI Monitoring started');
            this.showMonitoringStatus(true);
            return true;
            
        } catch (error) {
            console.error('Failed to start AI Monitoring:', error);
            this.showError('AI Monitoring failed to start', error.message);
            return false;
        }
    }
    
    // Stop monitoring
    async stopMonitoring() {
        if (!this.isIntegrated || !this.examMonitoring) {
            return;
        }
        
        try {
            this.examMonitoring.stopMonitoring();
            this.showMonitoringStatus(false);
            console.log('AI Monitoring stopped');
        } catch (error) {
            console.error('Error stopping AI Monitoring:', error);
        }
    }
    
    // Setup event listeners for integration
    setupEventListeners() {
        if (!this.examMonitoring) return;
        
        // Listen for face registration events
        this.examMonitoring.onFaceRegistered = (data) => {
            console.log('Face registered:', data);
            this.showNotification('Face registration successful!', 'success');
            
            // Update assessment status
            this.updateAssessmentStatus('faceRegistered', data);
        };
        
        // Listen for violations
        this.examMonitoring.onViolation = (type, data) => {
            console.log(`Violation detected: ${type}`, data);
            
            // Update UI with violation details
            this.showViolation(type, data);
            
            // Log violation to server
            this.logViolationToServer(type, data);
        };
        
        // Listen for auto-flagging
        this.examMonitoring.onAutoFlagged = (data) => {
            console.warn('Assessment auto-flagged:', data);
            this.showCriticalWarning(data);
            
            // Notify server about auto-flagging
            this.notifyAutoFlagging(data);
        };
    }
    
    // Update assessment status
    updateAssessmentStatus(status, data) {
        // This function should update any existing assessment status displays
        const statusElement = document.getElementById('assessmentStatus');
        if (statusElement) {
            switch(status) {
                case 'faceRegistered':
                    statusElement.innerHTML = `
                        <span class="status-badge success">✅ Face Registered</span>
                        <small>${new Date(data.registeredAt).toLocaleTimeString()}</small>
                    `;
                    break;
                case 'monitoringActive':
                    statusElement.innerHTML = `
                        <span class="status-badge active">🟢 Monitoring Active</span>
                        <small>Warnings: ${data.warningCount || 0}</small>
                    `;
                    break;
                case 'flagged':
                    statusElement.innerHTML = `
                        <span class="status-badge critical">🚨 Flagged for Review</span>
                        <small>${data.reason || 'Multiple violations detected'}</small>
                    `;
                    break;
            }
        }
    }
    
    // Show monitoring status
    showMonitoringStatus(isActive) {
        const container = document.getElementById('aiMonitoringStatus');
        if (!container) {
            // Create status container if it doesn't exist
            this.createStatusContainer();
            this.showMonitoringStatus(isActive);
            return;
        }
        
        if (isActive) {
            container.innerHTML = `
                <div class="ai-monitoring-status active">
                    <span class="status-icon">🟢</span>
                    <span class="status-text">AI Monitoring Active</span>
                    <span class="status-warnings" id="aiWarningCount">0 warnings</span>
                </div>
            `;
        } else {
            container.innerHTML = `
                <div class="ai-monitoring-status inactive">
                    <span class="status-icon">⚪</span>
                    <span class="status-text">AI Monitoring Inactive</span>
                </div>
            `;
        }
        
        // Add CSS if not already present
        this.addMonitoringCSS();
    }
    
    // Create status container
    createStatusContainer() {
        const container = document.createElement('div');
        container.id = 'aiMonitoringStatus';
        container.className = 'ai-monitoring-container';
        
        // Try to insert near existing camera status
        const cameraStatus = document.querySelector('.camera-status, #cameraCheckStatus');
        if (cameraStatus && cameraStatus.parentNode) {
            cameraStatus.parentNode.insertBefore(container, cameraStatus.nextSibling);
        } else {
            // Insert near the top of the assessment page
            const assessmentHeader = document.querySelector('.assessment-header');
            if (assessmentHeader) {
                assessmentHeader.appendChild(container);
            } else {
                document.body.insertBefore(container, document.body.firstChild);
            }
        }
    }
    
    // Add monitoring CSS
    addMonitoringCSS() {
        if (document.getElementById('ai-monitoring-css')) return;
        
        const style = document.createElement('style');
        style.id = 'ai-monitoring-css';
        style.textContent = `
            .ai-monitoring-container {
                margin: 10px 0;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
            }
            
            .ai-monitoring-status {
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 10px 15px;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 500;
                border: 1px solid;
            }
            
            .ai-monitoring-status.active {
                background: #f0faf4;
                border-color: #a6d5b9;
                color: #0d8b55;
            }
            
            .ai-monitoring-status.inactive {
                background: #f8fafc;
                border-color: #cbd5e1;
                color: #64748b;
            }
            
            .ai-monitoring-status .status-icon {
                font-size: 16px;
            }
            
            .ai-monitoring-status .status-text {
                flex-grow: 1;
            }
            
            .ai-monitoring-status .status-warnings {
                background: #fef3c7;
                color: #92400e;
                padding: 2px 8px;
                border-radius: 12px;
                font-size: 12px;
                font-weight: 600;
            }
            
            .ai-monitoring-critical {
                background: #fef2f2;
                border: 2px solid #ef4444;
                color: #b91c1c;
                padding: 15px;
                border-radius: 10px;
                margin: 10px 0;
                animation: pulse 1.5s infinite;
            }
            
            @keyframes pulse {
                0% { opacity: 1; }
                50% { opacity: 0.7; }
                100% { opacity: 1; }
            }
            
            .ai-monitoring-notification {
                position: fixed;
                top: 100px;
                right: 20px;
                background: #1e293b;
                color: white;
                padding: 15px 20px;
                border-radius: 8px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.3);
                z-index: 9999;
                max-width: 400px;
                animation: slideInRight 0.3s ease-out;
            }
            
            @keyframes slideInRight {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
        `;
        document.head.appendChild(style);
    }
    
    // Show violation in UI
    showViolation(type, data) {
        const violationMessages = {
            'FACE_MISMATCH': {
                title: '⚠️ Identity Mismatch',
                message: 'Different face detected! Please ensure only the registered student is attending.',
                level: 'high'
            },
            'MULTIPLE_FACES': {
                title: '⚠️ Multiple Faces Detected',
                message: `Warning: ${data.count || 2} faces detected. Only one student is allowed during the examination.`,
                level: 'high'
            },
            'MOBILE_PHONE': {
                title: '📱 Mobile Phone Detected',
                message: 'Mobile phones are strictly prohibited during the examination.',
                level: 'high'
            },
            'FACE_NOT_VISIBLE': {
                title: '👤 Face Not Visible',
                message: 'Please ensure your face is clearly visible in the camera frame.',
                level: 'medium'
            }
        };
        
        const violation = violationMessages[type] || {
            title: '⚠️ Violation Detected',
            message: `Warning: ${type} violation detected.`,
            level: 'medium'
        };
        
        // Show warning
        this.showNotification(violation.message, violation.level);
        
        // Update warning counter
        this.updateWarningCounter();
    }
    
    // Update warning counter
    updateWarningCounter() {
        const warningElement = document.getElementById('aiWarningCount');
        if (warningElement && this.examMonitoring) {
            const count = this.examMonitoring.state.currentWarnings || 0;
            warningElement.textContent = `${count} warning${count !== 1 ? 's' : ''}`;
            
            // Change style based on count
            if (count >= 3) {
                warningElement.style.background = '#fed7d7';
                warningElement.style.color = '#991b1b';
            }
        }
    }
    
    // Show critical warning for auto-flagging
    showCriticalWarning(data) {
        const warning = document.createElement('div');
        warning.className = 'ai-monitoring-critical';
        warning.innerHTML = `
            <div style="display: flex; align-items: flex-start; gap: 10px;">
                <span style="font-size: 24px;">🚨</span>
                <div>
                    <h4 style="margin: 0 0 5px 0;">Assessment Flagged for Review</h4>
                    <p style="margin: 0; font-size: 14px;">
                        Your assessment has been flagged for administrator review due to multiple violations.
                        Continue with caution.
                    </p>
                    ${data.reason ? `<p style="margin: 5px 0 0 0; font-size: 12px; color: #666;">Reason: ${data.reason}</p>` : ''}
                </div>
            </div>
        `;
        
        // Insert at the top of the assessment content
        const assessmentContent = document.querySelector('#liveAssessment, #questionsContainer, .assessment-container');
        if (assessmentContent) {
            assessmentContent.insertBefore(warning, assessmentContent.firstChild);
        } else {
            document.body.insertBefore(warning, document.body.firstChild);
        }
        
        // Auto-remove after 30 seconds
        setTimeout(() => {
            if (warning.parentNode) {
                warning.style.opacity = '0';
                warning.style.transition = 'opacity 0.5s ease';
                setTimeout(() => {
                    if (warning.parentNode) {
                        warning.parentNode.removeChild(warning);
                    }
                }, 500);
            }
        }, 30000);
    }
    
    // Show notification
    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = 'ai-monitoring-notification';
        
        const icons = {
            'success': '✅',
            'error': '❌',
            'warning': '⚠️',
            'info': 'ℹ️',
            'high': '⚠️',
            'medium': '⚠️'
        };
        
        notification.innerHTML = `
            <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 20px;">${icons[type] || icons.info}</span>
                <span style="font-size: 14px;">${message}</span>
            </div>
        `;
        
        document.body.appendChild(notification);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.style.opacity = '0';
                notification.style.transition = 'opacity 0.5s ease';
                setTimeout(() => {
                    if (notification.parentNode) {
                        notification.parentNode.removeChild(notification);
                    }
                }, 500);
            }
        }, 5000);
    }
    
    // Show error
    showError(title, message) {
        this.showNotification(`${title}: ${message}`, 'error');
    }
    
    // Log violation to server
    async logViolationToServer(type, data) {
        try {
            const token = localStorage.getItem('jwt');
            if (!token) return;
            
            const response = await fetch(`${this.config.apiUrl}/api/malpractice/log`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    assessmentId: this.assessmentData.assessmentId || this.assessmentData.taskId,
                    violationType: type,
                    violationData: data,
                    timestamp: new Date().toISOString()
                })
            });
            
            if (!response.ok) {
                console.error('Failed to log violation:', await response.text());
            }
        } catch (error) {
            console.error('Error logging violation:', error);
        }
    }
    
    // Notify server about auto-flagging
    async notifyAutoFlagging(data) {
        try {
            const token = localStorage.getItem('jwt');
            if (!token) return;
            
            const response = await fetch(`${this.config.apiUrl}/api/malpractice/flag`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    assessmentId: this.assessmentData.assessmentId || this.assessmentData.taskId,
                    flagData: data,
                    timestamp: new Date().toISOString()
                })
            });
            
            if (!response.ok) {
                console.error('Failed to notify auto-flagging:', await response.text());
            }
        } catch (error) {
            console.error('Error notifying auto-flagging:', error);
        }
    }
    
    // Clean up
    cleanup() {
        if (this.examMonitoring) {
            this.examMonitoring.stopMonitoring();
        }
        this.isIntegrated = false;
        this.examMonitoring = null;
        this.assessmentData = null;
    }
}

// Create global instance
const aiMonitoringIntegration = new AIMonitoringIntegration();

// Export for use in assessment.js
window.AIMonitoringIntegration = AIMonitoringIntegration;
window.aiMonitoringIntegration = aiMonitoringIntegration;