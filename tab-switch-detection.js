/*
   Tab Switch Detection for CareerBridge Exam Monitoring
   Detects when students switch browser tabs during examinations
*/

class TabSwitchDetection {
    constructor(config = {}) {
        this.config = {
            cooldownPeriod: 5000, // 5 seconds cooldown between tab switch detections
            maxSwitchesBeforeFlag: 3, // Flag after 3 tab switches
            enableBlurDetection: true,
            enableVisibilityDetection: true,
            ...config
        };
        
        this.state = {
            isMonitoring: false,
            tabSwitchCount: 0,
            lastTabSwitchTime: 0,
            lastFocusTime: Date.now(),
            isCurrentlyFocused: true,
            violationCallback: null,
            assessmentId: null
        };
        
        this.init();
    }
    
    init() {
        console.log('Tab Switch Detection initialized');
    }
    
    // Start monitoring for tab switches
    startMonitoring(assessmentId, onViolationCallback) {
        if (this.state.isMonitoring) {
            console.warn('Tab switch monitoring already active');
            return;
        }
        
        this.state.assessmentId = assessmentId;
        this.state.violationCallback = onViolationCallback;
        this.state.isMonitoring = true;
        this.state.tabSwitchCount = 0;
        this.state.lastTabSwitchTime = 0;
        this.state.lastFocusTime = Date.now();
        this.state.isCurrentlyFocused = true;
        
        // Set up event listeners
        this.setupEventListeners();
        
        console.log('Tab switch monitoring started');
        return true;
    }
    
    // Stop monitoring
    stopMonitoring() {
        if (!this.state.isMonitoring) return;
        
        this.removeEventListeners();
        this.state.isMonitoring = false;
        this.state.violationCallback = null;
        
        console.log('Tab switch monitoring stopped');
    }
    
    // Set up event listeners
    setupEventListeners() {
        if (this.config.enableBlurDetection) {
            window.addEventListener('blur', this.handleBlur.bind(this));
            window.addEventListener('focus', this.handleFocus.bind(this));
        }
        
        if (this.config.enableVisibilityDetection) {
            document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
        }
        
        // Also monitor mouse leave and window resize (common when switching)
        window.addEventListener('mouseleave', this.handleMouseLeave.bind(this));
        window.addEventListener('resize', this.handleResize.bind(this));
        
        // Monitor keyboard shortcuts (Alt+Tab, Ctrl+Tab)
        document.addEventListener('keydown', this.handleKeyDown.bind(this));
    }
    
    // Remove event listeners
    removeEventListeners() {
        window.removeEventListener('blur', this.handleBlur.bind(this));
        window.removeEventListener('focus', this.handleFocus.bind(this));
        document.removeEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
        window.removeEventListener('mouseleave', this.handleMouseLeave.bind(this));
        window.removeEventListener('resize', this.handleResize.bind(this));
        document.removeEventListener('keydown', this.handleKeyDown.bind(this));
    }
    
    // Handle window blur event
    handleBlur(event) {
        if (!this.state.isMonitoring || !this.state.isCurrentlyFocused) return;
        
        const now = Date.now();
        const timeSinceLastSwitch = now - this.state.lastTabSwitchTime;
        
        // Check cooldown
        if (timeSinceLastSwitch < this.config.cooldownPeriod) {
            console.log('Skipping tab switch detection - in cooldown');
            return;
        }
        
        this.state.isCurrentlyFocused = false;
        this.state.lastTabSwitchTime = now;
        this.state.tabSwitchCount++;
        
        console.log(`Tab switch detected (${this.state.tabSwitchCount})`);
        
        // Record violation
        this.recordTabSwitch();
        
        // Check for flagging
        if (this.state.tabSwitchCount >= this.config.maxSwitchesBeforeFlag) {
            this.flagForExcessiveTabSwitches();
        }
    }
    
    // Handle window focus event
    handleFocus(event) {
        if (!this.state.isMonitoring) return;
        
        const now = Date.now();
        const timeSinceBlur = now - this.state.lastTabSwitchTime;
        
        // Only record if we were blurred for more than 1 second
        if (!this.state.isCurrentlyFocused && timeSinceBlur > 1000) {
            this.state.isCurrentlyFocused = true;
            this.state.lastFocusTime = now;
            
            // The violation was already recorded in handleBlur
            // But we can add additional logging here
            console.log('Window refocused after tab switch');
        } else {
            this.state.isCurrentlyFocused = true;
        }
    }
    
    // Handle visibility change
    handleVisibilityChange() {
        if (!this.state.isMonitoring) return;
        
        const now = Date.now();
        const isVisible = !document.hidden;
        
        if (!isVisible && this.state.isCurrentlyFocused) {
            // Page became hidden (tab switch, minimize, etc.)
            const timeSinceLastSwitch = now - this.state.lastTabSwitchTime;
            
            if (timeSinceLastSwitch >= this.config.cooldownPeriod) {
                this.state.isCurrentlyFocused = false;
                this.state.lastTabSwitchTime = now;
                this.state.tabSwitchCount++;
                
                console.log(`Page hidden detected (${this.state.tabSwitchCount})`);
                
                // Record violation
                this.recordTabSwitch('PAGE_HIDDEN');
            }
        } else if (isVisible && !this.state.isCurrentlyFocused) {
            // Page became visible again
            this.state.isCurrentlyFocused = true;
            this.state.lastFocusTime = now;
        }
    }
    
    // Handle mouse leave (when mouse leaves browser window)
    handleMouseLeave(event) {
        if (!this.state.isMonitoring || !this.state.isCurrentlyFocused) return;
        
        // Mouse leaving could indicate tab switch or window switch
        // We'll monitor but not immediately record as violation
        console.log('Mouse left browser window');
        
        // Set a timeout to check if focus is lost
        setTimeout(() => {
            if (!this.state.isCurrentlyFocused && document.hidden) {
                // Focus was actually lost
                const now = Date.now();
                const timeSinceLastSwitch = now - this.state.lastTabSwitchTime;
                
                if (timeSinceLastSwitch >= this.config.cooldownPeriod) {
                    this.state.tabSwitchCount++;
                    console.log(`Tab switch confirmed via mouse leave (${this.state.tabSwitchCount})`);
                    this.recordTabSwitch('MOUSE_LEAVE');
                }
            }
        }, 1000);
    }
    
    // Handle window resize (sometimes happens during tab/window switching)
    handleResize(event) {
        if (!this.state.isMonitoring) return;
        
        // Resize alone doesn't indicate tab switch, but combined with other events it might
        console.log('Window resized');
    }
    
    // Handle keyboard shortcuts for tab switching
    handleKeyDown(event) {
        if (!this.state.isMonitoring) return;
        
        // Detect common tab switching shortcuts
        const isAltTab = event.altKey && event.key === 'Tab';
        const isCtrlTab = event.ctrlKey && event.key === 'Tab';
        const isCmdTab = event.metaKey && event.key === 'Tab'; // Mac
        
        if (isAltTab || isCtrlTab || isCmdTab) {
            console.log('Tab switching shortcut detected:', event.key);
            
            // Set a flag to check if focus is lost shortly after
            setTimeout(() => {
                if (!this.state.isCurrentlyFocused || document.hidden) {
                    const now = Date.now();
                    const timeSinceLastSwitch = now - this.state.lastTabSwitchTime;
                    
                    if (timeSinceLastSwitch >= this.config.cooldownPeriod) {
                        this.state.tabSwitchCount++;
                        console.log(`Tab switch confirmed via shortcut (${this.state.tabSwitchCount})`);
                        this.recordTabSwitch('KEYBOARD_SHORTCUT');
                    }
                }
            }, 500);
        }
    }
    
    // Record tab switch violation
    recordTabSwitch(detectionMethod = 'WINDOW_BLUR') {
        const now = Date.now();
        const violation = {
            type: 'TAB_SWITCH',
            timestamp: now,
            dateTime: new Date(now).toISOString(),
            detectionMethod: detectionMethod,
            switchCount: this.state.tabSwitchCount,
            duration: now - this.state.lastFocusTime,
            data: {
                isCurrentlyFocused: this.state.isCurrentlyFocused,
                documentHidden: document.hidden,
                cooldownRemaining: Math.max(0, this.config.cooldownPeriod - (now - this.state.lastTabSwitchTime))
            }
        };
        
        // Call the violation callback if provided
        if (this.state.violationCallback && typeof this.state.violationCallback === 'function') {
            this.state.violationCallback(violation);
        }
        
        // Log for debugging
        console.log('Tab switch violation recorded:', violation);
        
        return violation;
    }
    
    // Flag for excessive tab switches
    flagForExcessiveTabSwitches() {
        const flagData = {
            type: 'EXCESSIVE_TAB_SWITCHES',
            timestamp: Date.now(),
            switchCount: this.state.tabSwitchCount,
            maxAllowed: this.config.maxSwitchesBeforeFlag,
            message: `Excessive tab switching detected (${this.state.tabSwitchCount} switches)`
        };
        
        console.warn('Excessive tab switches flagged:', flagData);
        
        // Could trigger a callback or event here
        // For now, just log it
        
        return flagData;
    }
    
    // Get current state
    getState() {
        return {
            isMonitoring: this.state.isMonitoring,
            tabSwitchCount: this.state.tabSwitchCount,
            lastTabSwitchTime: this.state.lastTabSwitchTime,
            lastFocusTime: this.state.lastFocusTime,
            isCurrentlyFocused: this.state.isCurrentlyFocused,
            cooldownRemaining: Math.max(0, this.config.cooldownPeriod - (Date.now() - this.state.lastTabSwitchTime)),
            documentHidden: document.hidden
        };
    }
    
    // Reset counters
    reset() {
        this.state.tabSwitchCount = 0;
        this.state.lastTabSwitchTime = 0;
        this.state.lastFocusTime = Date.now();
        console.log('Tab switch counters reset');
    }
    
    // Clean up
    dispose() {
        this.stopMonitoring();
        console.log('Tab Switch Detection disposed');
    }
}

// Create global instance
const tabSwitchDetection = new TabSwitchDetection();

// Export for use
window.TabSwitchDetection = TabSwitchDetection;
window.tabSwitchDetection = tabSwitchDetection;