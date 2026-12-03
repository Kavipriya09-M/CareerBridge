/*
   Malpractice Detection and Warning System for CareerBridge
   Manages warning levels, auto-flagging, and violation tracking
*/

class MalpracticeWarningSystem {
    constructor(config = {}) {
        this.config = {
            apiUrl: 'http://localhost:5000',
            maxWarnings: 5, // Auto-flag after 5 warnings
            warningResetInterval: 30000, // Reset warning counter after 30s of clean monitoring
            violationCooldown: 30000, // 30 seconds cooldown for same violation type
            autoFlagThresholds: {
                FACE_MISMATCH: 2,
                MULTIPLE_FACES: 2,
                MOBILE_PHONE: 1,
                FACE_NOT_VISIBLE: 3,
                TAB_SWITCH: 2,
                UNAUTHORIZED_OBJECT: 2
            },
            warningLevels: {
                LOW: { color: '#3b82f6', icon: 'ℹ️' },
                MEDIUM: { color: '#f59e0b', icon: '⚠️' },
                HIGH: { color: '#ef4444', icon: '🚨' },
                CRITICAL: { color: '#991b1b', icon: '🚫' }
            },
            ...config
        };
        
        this.state = {
            isActive: false,
            assessmentId: null,
            studentId: null,
            warningCount: 0,
            violationHistory: [],
            currentViolations: {},
            lastViolationTime: 0,
            warningLevel: 'LOW',
            isFlagged: false,
            flagReason: null,
            warningDisplay: null
        };
        
        this.init();
    }
    
    async init() {
        console.log('Malpractice Warning System initialized');
        
        // Load student info
        await this.loadStudentInfo();
        
        // Create warning display
        this.createWarningDisplay();
    }
    
    // Load student information from localStorage
    async loadStudentInfo() {
        try {
            const userData = localStorage.getItem('placementUser');
            if (userData) {
                const user = JSON.parse(userData);
                this.state.studentId = user._id;
                this.state.studentName = user.name;
                this.state.registerNumber = user.registerNumber;
                this.state.department = user.department;
            }
        } catch (error) {
            console.warn('Failed to load student info:', error);
        }
    }
    
    // Start monitoring for an assessment
    async startMonitoring(assessmentId, assessmentName = 'Assessment') {
        this.state.assessmentId = assessmentId;
        this.state.assessmentName = assessmentName;
        this.state.isActive = true;
        
        // Reset state for new assessment
        this.state.warningCount = 0;
        this.state.violationHistory = [];
        this.state.currentViolations = {};
        this.state.warningLevel = 'LOW';
        this.state.isFlagged = false;
        this.state.flagReason = null;
        
        // Update display
        this.updateWarningDisplay();
        
        console.log(`Malpractice monitoring started for assessment: ${assessmentName}`);
        
        // Load existing violations from server
        await this.loadExistingViolations();
        
        return true;
    }
    
    // Stop monitoring
    stopMonitoring() {
        this.state.isActive = false;
        
        // Save final state to server
        this.saveMonitoringState();
        
        console.log('Malpractice monitoring stopped');
    }
    
    // Record a violation
    async recordViolation(type, data = {}) {
        if (!this.state.isActive) {
            console.warn('Cannot record violation - monitoring not active');
            return;
        }
        
        const now = Date.now();
        const violationId = `violation_${type}_${now}`;
        
        // Check cooldown for this violation type
        if (this.isViolationInCooldown(type)) {
            console.log(`Skipping ${type} violation - in cooldown`);
            return;
        }
        
        // Create violation object
        const violation = {
            id: violationId,
            type: type,
            timestamp: now,
            dateTime: new Date(now).toISOString(),
            data: data,
            warningLevel: this.getViolationWarningLevel(type, data),
            isRepeat: this.isRepeatViolation(type),
            autoFlagged: false
        };
        
        // Add to history
        this.state.violationHistory.push(violation);
        
        // Update current violations
        this.state.currentViolations[type] = this.state.currentViolations[type] || [];
        this.state.currentViolations[type].push(violation);
        
        // Update warning count
        this.state.warningCount++;
        
        // Update last violation time
        this.state.lastViolationTime = now;
        
        // Set cooldown for this violation type
        this.setViolationCooldown(type);
        
        // Update warning level
        this.updateWarningLevel();
        
        // Show warning to user
        this.showViolationWarning(violation);
        
        // Send to server
        await this.logViolationToServer(violation);
        
        // Check for auto-flagging
        this.checkAutoFlagging();
        
        console.log(`Violation recorded: ${type} (Level: ${violation.warningLevel})`);
        
        return violation;
    }
    
    // Check if violation type is in cooldown
    isViolationInCooldown(type) {
        const violations = this.state.currentViolations[type] || [];
        if (violations.length === 0) return false;
        
        const lastViolation = violations[violations.length - 1];
        const timeSinceLast = Date.now() - lastViolation.timestamp;
        
        return timeSinceLast < this.config.violationCooldown;
    }
    
    // Set cooldown for violation type
    setViolationCooldown(type) {
        // Cooldown is tracked in the violation records
        // This is checked in isViolationInCooldown
    }
    
    // Check if violation is a repeat
    isRepeatViolation(type) {
        const violations = this.state.currentViolations[type] || [];
        return violations.length > 1;
    }
    
    // Get warning level for violation type
    getViolationWarningLevel(type, data) {
        const thresholds = this.config.autoFlagThresholds;
        
        switch(type) {
            case 'FACE_MISMATCH':
                return data.score !== undefined && data.score < 0.3 ? 'HIGH' : 'MEDIUM';
                
            case 'MULTIPLE_FACES':
                return data.count !== undefined && data.count > 2 ? 'HIGH' : 'MEDIUM';
                
            case 'MOBILE_PHONE':
                return 'HIGH';
                
            case 'FACE_NOT_VISIBLE':
                // Check if this is a prolonged absence
                if (data.duration && data.duration > 30000) { // 30 seconds
                    return 'HIGH';
                }
                return 'MEDIUM';
                
            case 'TAB_SWITCH':
                return data.count !== undefined && data.count > 3 ? 'HIGH' : 'MEDIUM';
                
            case 'UNAUTHORIZED_OBJECT':
                return 'MEDIUM';
                
            default:
                return 'LOW';
        }
    }
    
    // Update overall warning level
    updateWarningLevel() {
        if (this.state.isFlagged) {
            this.state.warningLevel = 'CRITICAL';
            return;
        }
        
        const highViolations = this.state.violationHistory.filter(
            v => v.warningLevel === 'HIGH'
        ).length;
        
        const mediumViolations = this.state.violationHistory.filter(
            v => v.warningLevel === 'MEDIUM'
        ).length;
        
        if (highViolations >= 2 || this.state.warningCount >= this.config.maxWarnings) {
            this.state.warningLevel = 'HIGH';
        } else if (mediumViolations >= 3 || this.state.warningCount >= 3) {
            this.state.warningLevel = 'MEDIUM';
        } else {
            this.state.warningLevel = 'LOW';
        }
        
        this.updateWarningDisplay();
    }
    
    // Check for auto-flagging
    checkAutoFlagging() {
        if (this.state.isFlagged) return;
        
        const thresholds = this.config.autoFlagThresholds;
        
        // Check each violation type threshold
        for (const [type, threshold] of Object.entries(thresholds)) {
            const violations = this.state.currentViolations[type] || [];
            
            if (violations.length >= threshold) {
                this.flagForReview(
                    `Exceeded ${type} threshold (${violations.length} violations)`,
                    type
                );
                return;
            }
        }
        
        // Check total warning count
        if (this.state.warningCount >= this.config.maxWarnings) {
            this.flagForReview(
                `Exceeded maximum warning count (${this.state.warningCount} warnings)`,
                'MAX_WARNINGS'
            );
            return;
        }
        
        // Check for multiple high-level violations
        const highViolations = this.state.violationHistory.filter(
            v => v.warningLevel === 'HIGH'
        );
        
        if (highViolations.length >= 2) {
            this.flagForReview(
                `Multiple high-level violations detected (${highViolations.length})`,
                'MULTIPLE_HIGH_VIOLATIONS'
            );
            return;
        }
    }
    
    // Flag assessment for review
    async flagForReview(reason, violationType = 'OTHER') {
        if (this.state.isFlagged) return;
        
        this.state.isFlagged = true;
        this.state.flagReason = reason;
        this.state.warningLevel = 'CRITICAL';
        
        // Mark relevant violations as auto-flagged
        this.state.violationHistory.forEach(violation => {
            if (violation.type === violationType || violation.warningLevel === 'HIGH') {
                violation.autoFlagged = true;
            }
        });
        
        // Update display
        this.updateWarningDisplay();
        
        // Show critical warning
        this.showCriticalWarning(reason);
        
        // Send flag notification to server
        await this.flagAssessmentOnServer(reason);
        
        console.warn(`Assessment flagged for review: ${reason}`);
    }
    
    // Show violation warning to user
    showViolationWarning(violation) {
        const warningConfig = {
            FACE_MISMATCH: {
                title: 'Identity Mismatch Detected',
                message: 'Please ensure that only the registered student is attending the examination.',
                duration: 10000
            },
            MULTIPLE_FACES: {
                title: 'Multiple Faces Detected',
                message: 'Only one student is allowed during the examination.',
                duration: 10000
            },
            MOBILE_PHONE: {
                title: 'Mobile Phone Detected',
                message: 'Mobile phones are strictly prohibited during the examination.',
                duration: 15000
            },
            FACE_NOT_VISIBLE: {
                title: 'Face Not Visible',
                message: 'Please ensure your face is clearly visible in the camera frame.',
                duration: 8000
            },
            TAB_SWITCH: {
                title: 'Tab Switch Detected',
                message: 'Switching tabs during the examination is not allowed.',
                duration: 10000
            },
            UNAUTHORIZED_OBJECT: {
                title: 'Unauthorized Object Detected',
                message: 'Please remove prohibited objects from the camera view.',
                duration: 10000
            }
        };
        
        const config = warningConfig[violation.type] || {
            title: 'Violation Detected',
            message: 'A monitoring violation has been detected.',
            duration: 8000
        };
        
        // Create warning element
        const warningElement = this.createWarningElement(
            config.title,
            config.message,
            violation.warningLevel,
            config.duration
        );
        
        // Add to warning display
        if (this.state.warningDisplay) {
            this.state.warningDisplay.appendChild(warningElement);
        }
        
        // Also show as toast notification
        this.showToastNotification(config.title, config.message, violation.warningLevel);
    }
    
    // Show critical warning for flagged assessment
    showCriticalWarning(reason) {
        const warningElement = document.createElement('div');
        warningElement.className = 'malpractice-critical-warning';
        warningElement.innerHTML = `
            <div class="critical-warning-content">
                <div class="critical-warning-icon">🚨</div>
                <div class="critical-warning-text">
                    <h4>Assessment Flagged for Review</h4>
                    <p>${reason}</p>
                    <p class="critical-warning-note">This incident will be reviewed by administrators.</p>
                </div>
            </div>
        `;
        
        warningElement.style.cssText = `
            position: fixed;
            top: 100px;
            left: 50%;
            transform: translateX(-50%);
            background: #fee2e2;
            border: 2px solid #dc2626;
            border-radius: 10px;
            padding: 20px;
            max-width: 600px;
            width: 90%;
            z-index: 10000;
            box-shadow: 0 10px 30px rgba(220, 38, 38, 0.3);
            animation: slideInDown 0.3s ease-out;
        `;
        
        const contentStyle = `
            display: flex;
            align-items: flex-start;
            gap: 15px;
        `;
        
        const iconStyle = `
            font-size: 40px;
            flex-shrink: 0;
        `;
        
        const textStyle = `
            flex-grow: 1;
        `;
        
        const noteStyle = `
            font-size: 12px;
            color: #666;
            margin-top: 8px;
        `;
        
        document.body.appendChild(warningElement);
        
        // Don't auto-remove critical warnings
        // They'll be removed when monitoring stops
    }
    
    // Create warning element
    createWarningElement(title, message, level, duration = 8000) {
        const levelConfig = this.config.warningLevels[level] || this.config.warningLevels.MEDIUM;
        
        const warningElement = document.createElement('div');
        warningElement.className = `malpractice-warning-item level-${level.toLowerCase()}`;
        
        warningElement.innerHTML = `
            <div class="warning-header">
                <span class="warning-icon">${levelConfig.icon}</span>
                <span class="warning-title">${title}</span>
                <span class="warning-time">${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
            </div>
            <div class="warning-message">${message}</div>
            <div class="warning-level">${level}</div>
        `;
        
        warningElement.style.cssText = `
            background: white;
            border-left: 4px solid ${levelConfig.color};
            border-radius: 8px;
            padding: 12px 15px;
            margin-bottom: 10px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            animation: slideInRight 0.3s ease-out;
        `;
        
        const headerStyle = `
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 5px;
        `;
        
        const iconStyle = `
            font-size: 18px;
        `;
        
        const titleStyle = `
            font-weight: 600;
            color: #1f2937;
            flex-grow: 1;
        `;
        
        const timeStyle = `
            font-size: 11px;
            color: #6b7280;
        `;
        
        const messageStyle = `
            font-size: 13px;
            color: #4b5563;
            margin-bottom: 8px;
        `;
        
        const levelStyle = `
            display: inline-block;
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 10px;
            font-weight: 600;
            background: ${levelConfig.color}20;
            color: ${levelConfig.color};
        `;
        
        // Auto-remove after duration
        if (duration > 0) {
            setTimeout(() => {
                if (warningElement.parentNode) {
                    warningElement.style.opacity = '0';
                    warningElement.style.transition = 'opacity 0.5s ease';
                    setTimeout(() => {
                        if (warningElement.parentNode) {
                            warningElement.parentNode.removeChild(warningElement);
                        }
                    }, 500);
                }
            }, duration);
        }
        
        return warningElement;
    }
    
    // Show toast notification
    showToastNotification(title, message, level = 'MEDIUM') {
        const levelConfig = this.config.warningLevels[level] || this.config.warningLevels.MEDIUM;
        
        const toast = document.createElement('div');
        toast.className = 'malpractice-toast-notification';
        
        toast.innerHTML = `
            <div class="toast-content">
                <span class="toast-icon">${levelConfig.icon}</span>
                <div class="toast-text">
                    <div class="toast-title">${title}</div>
                    <div class="toast-message">${message}</div>
                </div>
                <button class="toast-close">×</button>
            </div>
        `;
        
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: white;
            border-left: 4px solid ${levelConfig.color};
            border-radius: 8px;
            padding: 15px;
            max-width: 400px;
            z-index: 9999;
            box-shadow: 0 4px 20px rgba(0,0,0,0.15);
            animation: slideInRight 0.3s ease-out;
        `;
        
        const contentStyle = `
            display: flex;
            align-items: flex-start;
            gap: 12px;
        `;
        
        const iconStyle = `
            font-size: 24px;
            flex-shrink: 0;
            margin-top: 2px;
        `;
        
        const textStyle = `
            flex-grow: 1;
        `;
        
        const titleStyle = `
            font-weight: 600;
            color: #1f2937;
            margin-bottom: 4px;
            font-size: 14px;
        `;
        
        const messageStyle = `
            color: #4b5563;
            font-size: 13px;
            line-height: 1.4;
        `;
        
        const closeStyle = `
            background: none;
            border: none;
            font-size: 20px;
            color: #9ca3af;
            cursor: pointer;
            padding: 0;
            width: 24px;
            height: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        `;
        
        document.body.appendChild(toast);
        
        // Add close button listener
        const closeBtn = toast.querySelector('.toast-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                toast.style.opacity = '0';
                toast.style.transition = 'opacity 0.3s ease';
                setTimeout(() => {
                    if (toast.parentNode) {
                        toast.parentNode.removeChild(toast);
                    }
                }, 300);
            });
        }
        
        // Auto-remove after 8 seconds
        setTimeout(() => {
            if (toast.parentNode) {
                toast.style.opacity = '0';
                toast.style.transition = 'opacity 0.5s ease';
                setTimeout(() => {
                    if (toast.parentNode) {
                        toast.parentNode.removeChild(toast);
                    }
                }, 500);
            }
        }, 8000);
    }
    
    // Create warning display container
    createWarningDisplay() {
        // Remove existing display if any
        const existingDisplay = document.getElementById('malpractice-warning-display');
        if (existingDisplay) {
            existingDisplay.remove();
        }
        
        // Create new display
        const display = document.createElement('div');
        display.id = 'malpractice-warning-display';
        display.className = 'malpractice-warning-display';
        
        display.innerHTML = `
            <div class="warning-display-header">
                <h4>Monitoring Alerts</h4>
                <div class="warning-stats">
                    <span class="warning-count" id="malpractice-warning-count">0</span>
                    <span class="warning-level-badge" id="malpractice-warning-level">LOW</span>
                </div>
            </div>
            <div class="warning-list" id="malpractice-warning-list"></div>
        `;
        
        display.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            width: 350px;
            max-height: 400px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
            z-index: 9998;
            overflow: hidden;
            border: 1px solid #e5e7eb;
        `;
        
        const headerStyle = `
            background: #f9fafb;
            padding: 15px 20px;
            border-bottom: 1px solid #e5e7eb;
            display: flex;
            justify-content: space-between;
            align-items: center;
        `;
        
        const headerTitleStyle = `
            font-size: 16px;
            font-weight: 600;
            color: #1f2937;
            margin: 0;
        `;
        
        const statsStyle = `
            display: flex;
            align-items: center;
            gap: 10px;
        `;
        
        const countStyle = `
            background: #3b82f6;
            color: white;
            padding: 4px 10px;
            border-radius: 12px;
            font-size: 12px;
            font-weight: 600;
        `;
        
        const levelBadgeStyle = `
            padding: 4px 10px;
            border-radius: 12px;
            font-size: 11px;
            font-weight: 600;
        `;
        
        const listStyle = `
            padding: 15px;
            max-height: 330px;
            overflow-y: auto;
        `;
        
        document.body.appendChild(display);
        this.state.warningDisplay = display;
        
        // Add CSS animations
        this.addWarningSystemCSS();
        
        return display;
    }
    
    // Update warning display
    updateWarningDisplay() {
        const display = this.state.warningDisplay;
        if (!display) return;
        
        // Update warning count
        const countElement = document.getElementById('malpractice-warning-count');
        if (countElement) {
            countElement.textContent = this.state.warningCount;
            
            // Update color based on count
            if (this.state.warningCount >= this.config.maxWarnings) {
                countElement.style.background = '#ef4444';
            } else if (this.state.warningCount >= 3) {
                countElement.style.background = '#f59e0b';
            } else {
                countElement.style.background = '#3b82f6';
            }
        }
        
        // Update warning level badge
        const levelElement = document.getElementById('malpractice-warning-level');
        if (levelElement) {
            levelElement.textContent = this.state.warningLevel;
            
            // Update color based on level
            const levelConfig = this.config.warningLevels[this.state.warningLevel];
            if (levelConfig) {
                levelElement.style.background = `${levelConfig.color}20`;
                levelElement.style.color = levelConfig.color;
                levelElement.style.border = `1px solid ${levelConfig.color}`;
            }
        }
        
        // Show/hide warning list based on warning level
        const warningList = document.getElementById('malpractice-warning-list');
        if (warningList) {
            if (this.state.warningLevel === 'LOW' && this.state.warningCount === 0) {
                warningList.innerHTML = `
                    <div class="no-warnings">
                        <div style="text-align: center; padding: 30px 20px; color: #6b7280;">
                            <div style="font-size: 40px; margin-bottom: 10px;">👁️</div>
                            <p style="margin: 0; font-size: 14px;">Monitoring active</p>
                            <p style="margin: 5px 0 0 0; font-size: 12px; color: #9ca3af;">No violations detected</p>
                        </div>
                    </div>
                `;
            }
        }
    }
    
    // Add CSS for warning system
    addWarningSystemCSS() {
        if (document.getElementById('malpractice-warning-css')) return;
        
        const style = document.createElement('style');
        style.id = 'malpractice-warning-css';
        style.textContent = `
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
            
            @keyframes slideInDown {
                from {
                    transform: translate(-50%, -20px);
                    opacity: 0;
                }
                to {
                    transform: translate(-50%, 0);
                    opacity: 1;
                }
            }
            
            .malpractice-warning-list {
                scrollbar-width: thin;
                scrollbar-color: #cbd5e1 #f1f5f9;
            }
            
            .malpractice-warning-list::-webkit-scrollbar {
                width: 6px;
            }
            
            .malpractice-warning-list::-webkit-scrollbar-track {
                background: #f1f5f9;
                border-radius: 3px;
            }
            
            .malpractice-warning-list::-webkit-scrollbar-thumb {
                background: #cbd5e1;
                border-radius: 3px;
            }
            
            .malpractice-warning-list::-webkit-scrollbar-thumb:hover {
                background: #94a3b8;
            }
        `;
        document.head.appendChild(style);
    }
    
    // Server communication methods
    
    // Load existing violations from server
    async loadExistingViolations() {
        try {
            const token = localStorage.getItem('jwt');
            if (!token || !this.state.assessmentId) return;
            
            const response = await fetch(
                `${this.config.apiUrl}/api/malpractice/assessment/${this.state.assessmentId}/violations`,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );
            
            if (response.ok) {
                const data = await response.json();
                if (data.success && data.violations) {
                    // Process existing violations
                    data.violations.forEach(violation => {
                        this.state.violationHistory.push(violation);
                        this.state.warningCount++;
                        
                        // Update current violations by type
                        this.state.currentViolations[violation.type] = 
                            this.state.currentViolations[violation.type] || [];
                        this.state.currentViolations[violation.type].push(violation);
                    });
                    
                    // Update warning level
                    this.updateWarningLevel();
                    this.updateWarningDisplay();
                    
                    console.log(`Loaded ${data.violations.length} existing violations`);
                }
            }
        } catch (error) {
            console.error('Failed to load existing violations:', error);
        }
    }
    
    // Log violation to server
    async logViolationToServer(violation) {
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
                    assessmentId: this.state.assessmentId,
                    studentId: this.state.studentId,
                    registerNumber: this.state.registerNumber,
                    studentName: this.state.studentName,
                    department: this.state.department,
                    violationType: violation.type,
                    violationData: violation.data,
                    warningLevel: violation.warningLevel,
                    isRepeat: violation.isRepeat,
                    timestamp: violation.dateTime
                })
            });
            
            if (!response.ok) {
                console.error('Failed to log violation to server:', await response.text());
            }
        } catch (error) {
            console.error('Error logging violation to server:', error);
        }
    }
    
    // Flag assessment on server
    async flagAssessmentOnServer(reason) {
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
                    assessmentId: this.state.assessmentId,
                    studentId: this.state.studentId,
                    registerNumber: this.state.registerNumber,
                    studentName: this.state.studentName,
                    department: this.state.department,
                    flagReason: reason,
                    violationCount: this.state.warningCount,
                    violationHistory: this.state.violationHistory.slice(-10), // Last 10 violations
                    timestamp: new Date().toISOString()
                })
            });
            
            if (!response.ok) {
                console.error('Failed to flag assessment on server:', await response.text());
            }
        } catch (error) {
            console.error('Error flagging assessment on server:', error);
        }
    }
    
    // Save monitoring state to server
    async saveMonitoringState() {
        try {
            const token = localStorage.getItem('jwt');
            if (!token) return;
            
            const response = await fetch(`${this.config.apiUrl}/api/malpractice/save-state`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    assessmentId: this.state.assessmentId,
                    warningCount: this.state.warningCount,
                    warningLevel: this.state.warningLevel,
                    isFlagged: this.state.isFlagged,
                    flagReason: this.state.flagReason,
                    violationSummary: this.getViolationSummary(),
                    timestamp: new Date().toISOString()
                })
            });
            
            if (!response.ok) {
                console.error('Failed to save monitoring state:', await response.text());
            }
        } catch (error) {
            console.error('Error saving monitoring state:', error);
        }
    }
    
    // Get violation summary
    getViolationSummary() {
        const summary = {
            totalViolations: this.state.violationHistory.length,
            byType: {},
            byLevel: {},
            timeline: this.state.violationHistory.slice(-20).map(v => ({
                type: v.type,
                level: v.warningLevel,
                time: v.dateTime
            }))
        };
        
        // Count by type
        this.state.violationHistory.forEach(violation => {
            summary.byType[violation.type] = (summary.byType[violation.type] || 0) + 1;
            summary.byLevel[violation.warningLevel] = (summary.byLevel[violation.warningLevel] || 0) + 1;
        });
        
        return summary;
    }
    
    // Get current state for external access
    getState() {
        return {
            warningCount: this.state.warningCount,
            warningLevel: this.state.warningLevel,
            isFlagged: this.state.isFlagged,
            flagReason: this.state.flagReason,
            violationSummary: this.getViolationSummary(),
            currentViolations: { ...this.state.currentViolations }
        };
    }
    
    // Reset warnings (for clean monitoring period)
    resetWarnings() {
        const now = Date.now();
        const timeSinceLastViolation = now - this.state.lastViolationTime;
        
        // Only reset if enough time has passed without violations
        if (timeSinceLastViolation > this.config.warningResetInterval) {
            this.state.currentViolations = {};
            this.state.warningCount = 0;
            this.state.warningLevel = 'LOW';
            this.updateWarningDisplay();
            console.log('Warnings reset due to clean monitoring period');
        }
    }
    
    // Clean up
    dispose() {
        this.stopMonitoring();
        
        // Remove warning display
        if (this.state.warningDisplay && this.state.warningDisplay.parentNode) {
            this.state.warningDisplay.parentNode.removeChild(this.state.warningDisplay);
        }
        
        // Remove critical warnings
        const criticalWarnings = document.querySelectorAll('.malpractice-critical-warning');
        criticalWarnings.forEach(warning => {
            if (warning.parentNode) {
                warning.parentNode.removeChild(warning);
            }
        });
        
        // Remove toast notifications
        const toasts = document.querySelectorAll('.malpractice-toast-notification');
        toasts.forEach(toast => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        });
        
        this.state.isActive = false;
        console.log('Malpractice Warning System disposed');
    }
}

// Create global instance
const malpracticeWarningSystem = new MalpracticeWarningSystem();

// Export for use
window.MalpracticeWarningSystem = MalpracticeWarningSystem;
window.malpracticeWarningSystem = malpracticeWarningSystem;