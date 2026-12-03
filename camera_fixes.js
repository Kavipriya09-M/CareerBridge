// CareerBridge Camera Permission Fixes
// Enhanced camera permission handling for assessment system

// Enhanced permission checking with better user guidance
async function checkCameraPermissionsEnhanced() {
    console.log('Enhanced camera permission check');
    
    // Check if browser supports permission API
    if (!navigator.permissions || !navigator.permissions.query) {
        console.log('Permission API not supported, using getUserMedia directly');
        return { state: 'unknown', supported: false };
    }
    
    try {
        const permissionStatus = await navigator.permissions.query({ name: 'camera' });
        console.log('Camera permission state:', permissionStatus.state);
        
        const result = {
            state: permissionStatus.state,
            supported: true,
            canPrompt: permissionStatus.state === 'prompt',
            isGranted: permissionStatus.state === 'granted',
            isDenied: permissionStatus.state === 'denied'
        };
        
        // Add event listener for permission changes
        permissionStatus.onchange = () => {
            console.log('Camera permission changed to:', permissionStatus.state);
            updatePermissionUI(permissionStatus.state);
        };
        
        return result;
        
    } catch (error) {
        console.warn('Permission query failed:', error);
        return { state: 'error', supported: false, error: error.message };
    }
}

// Enhanced camera initialization with progressive enhancement
async function initializeCameraEnhanced(options = {}) {
    const {
        maxAttempts = 3,
        fallbackConstraints = [
            { video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false },
            { video: { facingMode: 'user' }, audio: false },
            { video: true, audio: false }
        ],
        timeout = 10000,
        showUserPrompt = true
    } = options;
    
    console.log('Enhanced camera initialization starting');
    
    // Check browser compatibility first
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not supported in this browser');
    }
    
    // Check if page is secure (localhost counts as secure)
    if (!window.isSecureContext) {
        console.warn('⚠️ Page not loaded in secure context. Camera may not work without HTTPS.');
        if (showUserPrompt) {
            showWarning('Camera access requires HTTPS or localhost. Current context may not be secure.', 'warning');
        }
    }
    
    let lastError = null;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        console.log(`Camera initialization attempt ${attempt}/${maxAttempts}`);
        
        for (const constraints of fallbackConstraints) {
            try {
                console.log('Trying constraints:', JSON.stringify(constraints));
                
                // Create abort controller for timeout
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), timeout);
                
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({
                        ...constraints,
                        signal: controller.signal
                    });
                    
                    clearTimeout(timeoutId);
                    
                    // Verify stream is actually working
                    const videoTrack = stream.getVideoTracks()[0];
                    if (!videoTrack) {
                        throw new Error('No video track in stream');
                    }
                    
                    console.log(`✅ Camera initialized successfully on attempt ${attempt}`);
                    console.log('Stream active:', stream.active);
                    console.log('Video track:', {
                        label: videoTrack.label,
                        readyState: videoTrack.readyState,
                        enabled: videoTrack.enabled
                    });
                    
                    return {
                        stream,
                        constraintsUsed: constraints,
                        attempt: attempt,
                        trackInfo: {
                            label: videoTrack.label,
                            readyState: videoTrack.readyState,
                            enabled: videoTrack.enabled
                        }
                    };
                    
                } catch (error) {
                    clearTimeout(timeoutId);
                    
                    if (error.name === 'AbortError') {
                        throw new Error('Camera request timeout');
                    }
                    throw error;
                }
                
            } catch (error) {
                lastError = error;
                console.log(`❌ Constraint set failed: ${error.name}`);
                
                // If it's a permission error, no point trying other constraints
                if (error.name === 'NotAllowedError') {
                    console.log('Permission denied, stopping further attempts');
                    break;
                }
                
                // Wait before next attempt (except for permission errors)
                if (attempt < maxAttempts && error.name !== 'NotAllowedError') {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }
        }
        
        // If permission denied, don't continue with more attempts
        if (lastError && lastError.name === 'NotAllowedError') {
            break;
        }
    }
    
    // All attempts failed
    console.error('All camera initialization attempts failed');
    throw lastError || new Error('Camera initialization failed');
}

// Enhanced error handler with specific troubleshooting
function handleCameraErrorEnhanced(error, context = 'camera-check') {
    console.error(`Camera error in ${context}:`, error);
    
    const errorInfo = {
        name: error.name,
        message: error.message,
        context: context,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        isSecureContext: window.isSecureContext
    };
    
    let userMessage = '';
    let troubleshootingSteps = [];
    let severity = 'error';
    
    switch (error.name) {
        case 'NotAllowedError':
            userMessage = 'Camera access denied by browser or user';
            severity = 'error';
            troubleshootingSteps = [
                'Click the camera/lock icon in the browser address bar',
                'Select "Always allow" for this site (localhost:5000)',
                'Refresh the page and try again',
                'If no icon appears, check browser camera settings:',
                '  • Chrome: chrome://settings/content/camera',
                '  • Edge: edge://settings/content/camera',
                '  • Find localhost:5000 and set to "Allow"'
            ];
            break;
            
        case 'NotFoundError':
            userMessage = 'No camera found or camera not connected';
            severity = 'error';
            troubleshootingSteps = [
                'Check if camera is physically connected (for external webcams)',
                'For laptops: Ensure camera is not disabled',
                'Check Device Manager (Win + X → Device Manager):',
                '  • Look under "Cameras" or "Imaging devices"',
                '  • Right-click camera → Enable device',
                '  • Update camera drivers if needed'
            ];
            break;
            
        case 'NotReadableError':
            userMessage = 'Camera is in use by another application';
            severity = 'warning';
            troubleshootingSteps = [
                'Close all applications using the camera:',
                '  • Zoom, Microsoft Teams, Skype',
                '  • Discord, Google Meet',
                '  • Camera apps, Photo Booth',
                '  • Screen recording software',
                'Restart your computer if needed',
                'Try again after closing other applications'
            ];
            break;
            
        case 'OverconstrainedError':
            userMessage = 'Camera constraints cannot be met';
            severity = 'warning';
            troubleshootingSteps = [
                'Trying simpler camera settings',
                'Check if camera supports requested resolution',
                'Try different facing mode (user/environment)',
                'The system will automatically try fallback settings'
            ];
            break;
            
        case 'AbortError':
            userMessage = 'Camera request timeout';
            severity = 'warning';
            troubleshootingSteps = [
                'Camera initialization taking too long',
                'Check if camera is responding',
                'Try refreshing the page',
                'Check browser task manager for hung processes'
            ];
            break;
            
        default:
            userMessage = `Camera error: ${error.message}`;
            severity = 'error';
            troubleshootingSteps = [
                'Refresh the page and try again',
                'Try a different browser (Chrome/Edge recommended)',
                'Check browser console for detailed error',
                'Restart your computer'
            ];
    }
    
    // Log error details
    console.error('Camera error details:', errorInfo);
    
    return {
        errorInfo,
        userMessage,
        troubleshootingSteps,
        severity,
        displayMessage: `${userMessage}\n\nTroubleshooting:\n${troubleshootingSteps.map((step, i) => `${i + 1}. ${step}`).join('\n')}`
    };
}

// Browser-specific permission guidance
function getBrowserPermissionGuide() {
    const browser = detectBrowser();
    
    const guides = {
        chrome: {
            name: 'Google Chrome',
            icon: '🟢',
            steps: [
                'Click the lock icon (🔒) in the address bar',
                'Select "Site settings"',
                'Scroll to "Camera" section',
                'Change from "Ask (default)" to "Allow"',
                'Refresh the CareerBridge page'
            ],
            directUrl: 'chrome://settings/content/camera'
        },
        edge: {
            name: 'Microsoft Edge',
            icon: '🔵',
            steps: [
                'Click the camera icon (📷) in the address bar',
                'Select "Always allow on this site"',
                'If no icon appears: edge://settings/content/camera',
                'Find localhost:5000 and set to "Allow"',
                'Refresh the CareerBridge page'
            ],
            directUrl: 'edge://settings/content/camera'
        },
        firefox: {
            name: 'Mozilla Firefox',
            icon: '🟠',
            steps: [
                'Type "about:preferences#privacy" in address bar',
                'Scroll to "Permissions" → "Camera"',
                'Click "Settings" or "Exceptions"',
                'Add "http://localhost:5000" → "Allow"',
                'Refresh the CareerBridge page'
            ],
            directUrl: 'about:preferences#privacy'
        },
        safari: {
            name: 'Apple Safari',
            icon: '🔵',
            steps: [
                'Safari menu → Preferences → Websites',
                'Select "Camera" in left sidebar',
                'Find localhost:5000 in right panel',
                'Set dropdown to "Allow"',
                'Refresh the CareerBridge page'
            ],
            directUrl: null
        },
        unknown: {
            name: 'Your Browser',
            icon: '🌐',
            steps: [
                'Look for camera/lock icon in address bar',
                'Click it and allow camera access',
                'If no icon, check browser settings for camera permissions',
                'Find localhost:5000 and set to "Allow"',
                'Refresh the page and try again'
            ],
            directUrl: null
        }
    };
    
    return guides[browser] || guides.unknown;
}

// Detect current browser
function detectBrowser() {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('chrome') && !ua.includes('edg')) return 'chrome';
    if (ua.includes('edg')) return 'edge';
    if (ua.includes('firefox')) return 'firefox';
    if (ua.includes('safari') && !ua.includes('chrome')) return 'safari';
    return 'unknown';
}

// Create permission request UI
function createPermissionRequestUI() {
    const guide = getBrowserPermissionGuide();
    
    return `
        <div class="permission-request-ui" style="
            background: #fff8e6;
            border: 2px solid #ffeaa7;
            border-radius: 10px;
            padding: 20px;
            margin: 20px 0;
            text-align: left;
        ">
            <h3 style="color: #c58613; margin-bottom: 15px; display: flex; align-items: center; gap: 10px;">
                <span>${guide.icon}</span>
                <span>Allow Camera Access in ${guide.name}</span>
            </h3>
            
            <ol style="margin-left: 20px; margin-bottom: 15px;">
                ${guide.steps.map(step => `<li style="margin-bottom: 8px;">${step}</li>`).join('')}
            </ol>
            
            ${guide.directUrl ? `
                <div style="margin-top: 15px;">
                    <button onclick="window.open('${guide.directUrl}', '_blank')" style="
                        background: #0d8b55;
                        color: white;
                        border: none;
                        padding: 8px 16px;
                        border-radius: 6px;
                        cursor: pointer;
                        font-size: 14px;
                    ">
                        🔧 Open ${guide.name} Camera Settings
                    </button>
                </div>
            ` : ''}
            
            <div style="margin-top: 15px; font-size: 12px; color: #647c70;">
                <strong>Note:</strong> CareerBridge needs camera access for assessment monitoring.
                No video is recorded or stored permanently.
            </div>
        </div>
    `;
}

// Enhanced camera check for assessment system
async function enhancedCameraCheck() {
    console.log('Starting enhanced camera check');
    
    const preview = document.getElementById('cameraCheckPreview');
    const statusEl = document.getElementById('cameraCheckStatus');
    const btn = document.getElementById('checkCameraBtn');
    
    if (!preview || !statusEl || !btn) {
        console.error('Camera check UI elements not found');
        return false;
    }
    
    // Update UI
    btn.disabled = true;
    btn.textContent = '⏳ Checking camera...';
    statusEl.innerHTML = '<span class="status-dot pending"></span><span>Checking browser permissions...</span>';
    statusEl.classList.remove('ok');
    
    // Clean up existing stream
    if (window.mediaStream) {
        window.mediaStream.getTracks().forEach(track => track.stop());
        window.mediaStream = null;
    }
    
    try {
        // Step 1: Check permissions
        const permissionCheck = await checkCameraPermissionsEnhanced();
        console.log('Permission check result:', permissionCheck);
        
        if (permissionCheck.isDenied) {
            // Permission was previously denied
            statusEl.innerHTML = '<span class="status-dot error"></span><span>Camera permission denied</span>';
            btn.textContent = '🔧 Fix Permission';
            btn.disabled = false;
            
            // Show detailed permission guide
            preview.innerHTML = createPermissionRequestUI();
            return false;
        }
        
        // Step 2: Initialize camera
        statusEl.innerHTML = '<span class="status-dot pending"></span><span>Initializing camera...</span>';
        
        const result = await initializeCameraEnhanced({
            maxAttempts: 3,
            showUserPrompt: true
        });
        
        // Step 3: Display camera feed
        preview.innerHTML = '';
        const video = document.createElement('video');
        video.id = 'cameraCheckVideo';
        video.autoplay = true;
        video.muted = true;
        video.playsInline = true;
        video.style.width = '100%';
        video.style.height = '100%';
        video.style.objectFit = 'cover';
        video.style.borderRadius = '10px';
        video.srcObject = result.stream;
        preview.appendChild(video);
        
        // Store stream globally
        window.mediaStream = result.stream;
        
        // Step 4: Update UI
        statusEl.innerHTML = '<span class="status-dot ok"></span><span>✅ Camera working correctly!</span>';
        statusEl.classList.add('ok');
        btn.textContent = '✅ Camera Verified';
        btn.classList.add('btn-success');
        
        // Step 5: Enable start button if consent given
        const consentCheckbox = document.getElementById('consentCheckbox');
        if (consentCheckbox && consentCheckbox.checked) {
            const startBtn = document.getElementById('startAssessmentBtn');
            if (startBtn) {
                startBtn.disabled = false;
            }
        }
        
        console.log('Enhanced camera check completed successfully');
        return true;
        
    } catch (error) {
        console.error('Enhanced camera check failed:', error);
        
        // Handle error with enhanced diagnostics
        const errorHandling = handleCameraErrorEnhanced(error, 'enhanced-camera-check');
        
        // Update UI
        statusEl.innerHTML = `<span class="status-dot error"></span><span>${errorHandling.userMessage}</span>`;
        statusEl.classList.remove('ok');
        btn.textContent = '🔄 Retry Camera Check';
        btn.disabled = false;
        btn.classList.remove('btn-success');
        
        // Show troubleshooting UI
        preview.innerHTML = `
            <div style="padding: 20px; text-align: center;">
                <h4 style="color: #b91c1c; margin-bottom: 15px;">❌ ${errorHandling.userMessage}</h4>
                <div style="text-align: left; background: #f8f9fa; padding: 15px; border-radius: 8px; margin-bottom: 15px;">
                    <strong>Troubleshooting Steps:</strong>
                    <ol style="margin-left: 20px; margin-top: 10px;">
                        ${errorHandling.troubleshootingSteps.map((step, i) => `<li style="margin-bottom: 5px;">${step}</li>`).join('')}
                    </ol>
                </div>
                ${createPermissionRequestUI()}
                <div style="margin-top: 15px;">
                    <button onclick="window.enhancedCameraCheck()" style="
                        background: #0d8b55;
                        color: white;
                        border: none;
                        padding: 10px 20px;
                        border-radius: 6px;
                        cursor: pointer;
                        margin: 5px;
                    ">
                        🔄 Retry Camera Check
                    </button>
                    <button onclick="window.testSimpleCamera()" style="
                        background: #c58613;
                        color: white;
                        border: none;
                        padding: 10px 20px;
                        border-radius: 6px;
                        cursor: pointer;
                        margin: 5px;
                    ">
                        🧪 Test Simple Camera
                    </button>
                </div>
            </div>
        `;
        
        return false;
    }
}

// Simple camera test function
async function testSimpleCamera() {
    const preview = document.getElementById('cameraCheckPreview');
    if (!preview) return;
    
    preview.innerHTML = '<div style="padding: 20px; text-align: center; color: #647c70;">Testing camera with simplest settings...</div>';
    
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
        });
        
        const video = document.createElement('video');
        video.autoplay = true;
        video.muted = true;
        video.playsInline = true;
        video.style.width = '100%';
        video.style.height = '100%';
        video.style.objectFit = 'cover';
        video.srcObject = stream;
        
        preview.innerHTML = '';
        preview.appendChild(video);
        
        window.mediaStream = stream;
        
        const statusEl = document.getElementById('cameraCheckStatus');
        if (statusEl) {
            statusEl.innerHTML = '<span class="status-dot ok"></span><span>Simple camera test successful!</span>';
            statusEl.classList.add('ok');
        }
        
    } catch (error) {
        const errorHandling = handleCameraErrorEnhanced(error, 'simple-camera-test');
        preview.innerHTML = `
            <div style="padding: 20px; text-align: center;">
                <h4 style="color: #b91c1c;">❌ Simple Camera Test Failed</h4>
                <p style="color: #647c70;">${errorHandling.userMessage}</p>
                <div style="margin-top: 15px;">
                    <button onclick="window.enhancedCameraCheck()" style="
                        background: #0d8b55;
                        color: white;
                        border: none;
                        padding: 10px 20px;
                        border-radius: 6px;
                        cursor: pointer;
                    ">
                        🔄 Try Enhanced Check
                    </button>
                </div>
            </div>
        `;
    }
}

// Update permission UI helper
function updatePermissionUI(state) {
    const statusEl = document.getElementById('cameraCheckStatus');
    if (!statusEl) return;
    
    switch(state) {
        case 'granted':
            statusEl.innerHTML = '<span class="status-dot ok"></span><span>✅ Camera permission granted</span>';
            statusEl.classList.add('ok');
            break;
        case 'denied':
            statusEl.innerHTML = '<span class="status-dot error"></span><span>❌ Camera permission denied</span>';
            statusEl.classList.remove('ok');
            break;
        case 'prompt':
            statusEl.innerHTML = '<span class="status-dot pending"></span><span>🔄 Camera permission needed</span>';
            statusEl.classList.remove('ok');
            break;
    }
}

// Make functions available globally
window.checkCameraPermissionsEnhanced = checkCameraPermissionsEnhanced;
window.initializeCameraEnhanced = initializeCameraEnhanced;
window.handleCameraErrorEnhanced = handleCameraErrorEnhanced;
window.getBrowserPermissionGuide = getBrowserPermissionGuide;
window.enhancedCameraCheck = enhancedCameraCheck;
window.testSimpleCamera = testSimpleCamera;
window.updatePermissionUI = updatePermissionUI;

console.log('CareerBridge Camera Fixes loaded');