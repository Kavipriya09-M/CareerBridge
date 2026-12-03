// CareerBridge Assessment Camera Fix Patch
// This file provides fixes for camera permission handling in assessment.js

// First, let's check what functions need to be enhanced
console.log('Loading CareerBridge Assessment Camera Fix Patch...');

// Replace the checkCamera function with enhanced version
function patchCheckCameraFunction() {
    // Check if original function exists
    if (typeof window.checkCamera === 'function') {
        console.log('Original checkCamera function found, creating enhanced version');
        
        // Store original function
        window.originalCheckCamera = window.checkCamera;
        
        // Create enhanced version
        window.checkCamera = async function() {
            console.log('Using enhanced checkCamera function');
            
            const preview = document.getElementById('cameraCheckPreview');
            const statusEl = document.getElementById('cameraCheckStatus');
            const btn = document.getElementById('checkCameraBtn');
            
            if (!preview || !statusEl || !btn) {
                console.error('Camera check UI elements not found');
                return false;
            }
            
            // Clean up any existing stream first
            if (window.mediaStream) {
                window.mediaStream.getTracks().forEach(track => track.stop());
                window.mediaStream = null;
            }
            
            btn.disabled = true;
            btn.textContent = '⏳ Checking camera...';
            statusEl.innerHTML = '<span class="status-dot pending"></span><span>Checking browser permissions...</span>';
            statusEl.classList.remove('ok');
            
            try {
                // First check permission state
                if (navigator.permissions && navigator.permissions.query) {
                    try {
                        const permissionStatus = await navigator.permissions.query({ name: 'camera' });
                        console.log('Camera permission state:', permissionStatus.state);
                        
                        if (permissionStatus.state === 'denied') {
                            // Permission was previously denied, show detailed help
                            statusEl.innerHTML = '<span class="status-dot error"></span><span>Camera permission denied</span>';
                            btn.textContent = '🔧 Fix Permission';
                            btn.disabled = false;
                            
                            // Show permission fix UI
                            showPermissionFixUI();
                            return false;
                        }
                    } catch (permError) {
                        console.warn('Permission query failed:', permError);
                    }
                }
                
                // Try to get camera access with progressive enhancement
                statusEl.innerHTML = '<span class="status-dot pending"></span><span>Requesting camera access...</span>';
                
                const constraintSets = [
                    { 
                        video: { 
                            width: { ideal: 640, min: 320 },
                            height: { ideal: 480, min: 240 },
                            facingMode: 'user'
                        },
                        audio: false 
                    },
                    { video: { facingMode: 'user' }, audio: false },
                    { video: true, audio: false }
                ];
                
                let stream = null;
                let successfulConstraints = null;
                
                for (const constraints of constraintSets) {
                    try {
                        console.log('Trying constraints:', JSON.stringify(constraints));
                        stream = await navigator.mediaDevices.getUserMedia(constraints);
                        successfulConstraints = constraints;
                        console.log('✅ Success with constraints');
                        break;
                    } catch (error) {
                        console.log(`❌ Failed: ${error.name}`);
                        
                        // If permission denied, stop trying
                        if (error.name === 'NotAllowedError') {
                            throw error;
                        }
                        continue;
                    }
                }
                
                if (!stream) {
                    throw new Error('All constraint sets failed');
                }
                
                // Show preview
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
                video.srcObject = stream;
                preview.appendChild(video);
                
                // Wait for video to be ready
                await new Promise((resolve) => {
                    if (video.readyState >= 2) {
                        resolve();
                    } else {
                        video.onloadedmetadata = resolve;
                        video.oncanplay = resolve;
                        setTimeout(resolve, 1000);
                    }
                });
                
                // Store stream globally
                window.mediaStream = stream;
                
                // Update UI
                statusEl.innerHTML = '<span class="status-dot ok"></span><span>✅ Camera working correctly!</span>';
                statusEl.classList.add('ok');
                btn.textContent = '✅ Camera Verified';
                btn.classList.add('btn-success');
                
                // Enable start button if consent checked
                const consentCheckbox = document.getElementById('consentCheckbox');
                if (consentCheckbox && consentCheckbox.checked) {
                    const startBtn = document.getElementById('startAssessmentBtn');
                    if (startBtn) {
                        startBtn.disabled = false;
                    }
                }
                
                console.log('Enhanced camera check successful');
                return true;
                
            } catch (error) {
                console.error('Enhanced camera check failed:', error);
                
                // Handle specific error types
                let userMessage = 'Camera access failed: ';
                let showPermissionHelp = false;
                
                switch(error.name) {
                    case 'NotAllowedError':
                        userMessage = 'Camera permission denied';
                        showPermissionHelp = true;
                        break;
                    case 'NotFoundError':
                        userMessage = 'No camera found';
                        break;
                    case 'NotReadableError':
                        userMessage = 'Camera in use by another app';
                        break;
                    case 'OverconstrainedError':
                        userMessage = 'Camera constraints cannot be met';
                        break;
                    default:
                        userMessage = `Camera error: ${error.message}`;
                }
                
                statusEl.innerHTML = `<span class="status-dot error"></span><span>${userMessage}</span>`;
                statusEl.classList.remove('ok');
                btn.textContent = '🔄 Retry Camera Check';
                btn.disabled = false;
                btn.classList.remove('btn-success');
                
                // Show appropriate help
                if (showPermissionHelp) {
                    showPermissionFixUI();
                } else {
                    showGeneralTroubleshooting(error.name);
                }
                
                return false;
            }
        };
        
        console.log('Enhanced checkCamera function installed');
        return true;
    } else {
        console.warn('Original checkCamera function not found');
        return false;
    }
}

// Show permission fix UI
function showPermissionFixUI() {
    const preview = document.getElementById('cameraCheckPreview');
    if (!preview) return;
    
    const browser = detectBrowser();
    let guideHTML = '';
    
    switch(browser) {
        case 'chrome':
            guideHTML = `
                <div style="padding: 20px;">
                    <h4 style="color: #b91c1c; margin-bottom: 15px;">🔒 Camera Permission Denied</h4>
                    <p style="color: #647c70; margin-bottom: 15px;">To fix this in Google Chrome:</p>
                    <ol style="margin-left: 20px; color: #647c70;">
                        <li>Click the <strong>lock icon (🔒)</strong> in the address bar</li>
                        <li>Select <strong>"Site settings"</strong></li>
                        <li>Scroll to <strong>"Camera"</strong> section</li>
                        <li>Change from "Ask (default)" to <strong>"Allow"</strong></li>
                        <li>Refresh this page and try again</li>
                    </ol>
                    <div style="margin-top: 20px;">
                        <button onclick="window.open('chrome://settings/content/camera', '_blank')" 
                                style="background: #0d8b55; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; margin-right: 10px;">
                            🔧 Open Chrome Camera Settings
                        </button>
                        <button onclick="window.checkCamera()" 
                                style="background: #c58613; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer;">
                            🔄 Retry After Fixing
                        </button>
                    </div>
                </div>
            `;
            break;
            
        case 'edge':
            guideHTML = `
                <div style="padding: 20px;">
                    <h4 style="color: #b91c1c; margin-bottom: 15px;">🔒 Camera Permission Denied</h4>
                    <p style="color: #647c70; margin-bottom: 15px;">To fix this in Microsoft Edge:</p>
                    <ol style="margin-left: 20px; color: #647c70;">
                        <li>Click the <strong>camera icon (📷)</strong> in the address bar</li>
                        <li>Select <strong>"Always allow on this site"</strong></li>
                        <li>If no icon appears: edge://settings/content/camera</li>
                        <li>Find <strong>localhost:5000</strong> and set to <strong>"Allow"</strong></li>
                        <li>Refresh this page and try again</li>
                    </ol>
                    <div style="margin-top: 20px;">
                        <button onclick="window.open('edge://settings/content/camera', '_blank')" 
                                style="background: #0d8b55; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; margin-right: 10px;">
                            🔧 Open Edge Camera Settings
                        </button>
                        <button onclick="window.checkCamera()" 
                                style="background: #c58613; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer;">
                            🔄 Retry After Fixing
                        </button>
                    </div>
                </div>
            `;
            break;
            
        default:
            guideHTML = `
                <div style="padding: 20px;">
                    <h4 style="color: #b91c1c; margin-bottom: 15px;">🔒 Camera Permission Denied</h4>
                    <p style="color: #647c70; margin-bottom: 15px;">To fix camera permission:</p>
                    <ol style="margin-left: 20px; color: #647c70;">
                        <li>Look for the <strong>camera or lock icon</strong> in your browser's address bar</li>
                        <li>Click it and select <strong>"Always allow"</strong> or <strong>"Allow"</strong></li>
                        <li>If no icon appears, check your browser's camera settings</li>
                        <li>Find <strong>localhost:5000</strong> in the site permissions list</li>
                        <li>Set camera permission to <strong>"Allow"</strong></li>
                        <li>Refresh this page and try again</li>
                    </ol>
                    <div style="margin-top: 20px;">
                        <button onclick="window.checkCamera()" 
                                style="background: #0d8b55; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer;">
                            🔄 Retry Camera Check
                        </button>
                        <button onclick="testSimpleCameraFallback()" 
                                style="background: #c58613; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; margin-left: 10px;">
                            🧪 Test Simple Camera
                        </button>
                    </div>
                </div>
            `;
    }
    
    preview.innerHTML = guideHTML;
}

// Show general troubleshooting
function showGeneralTroubleshooting(errorType) {
    const preview = document.getElementById('cameraCheckPreview');
    if (!preview) return;
    
    let troubleshooting = '';
    
    switch(errorType) {
        case 'NotFoundError':
            troubleshooting = `
                <div style="padding: 20px;">
                    <h4 style="color: #b91c1c; margin-bottom: 15px;">📷 No Camera Found</h4>
                    <p style="color: #647c70; margin-bottom: 15px;">Troubleshooting steps:</p>
                    <ol style="margin-left: 20px; color: #647c70;">
                        <li>Check if camera is connected (for external webcams)</li>
                        <li>For laptops: Ensure camera is not disabled</li>
                        <li>Check Device Manager (Win + X → Device Manager)</li>
                        <li>Look under "Cameras" or "Imaging devices"</li>
                        <li>Right-click camera → Enable device</li>
                        <li>Update camera drivers if needed</li>
                    </ol>
                </div>
            `;
            break;
            
        case 'NotReadableError':
            troubleshooting = `
                <div style="padding: 20px;">
                    <h4 style="color: #b91c1c; margin-bottom: 15px;">📱 Camera in Use</h4>
                    <p style="color: #647c70; margin-bottom: 15px;">Another application is using your camera:</p>
                    <ul style="margin-left: 20px; color: #647c70;">
                        <li>Close Zoom, Microsoft Teams, Skype</li>
                        <li>Close Discord, Google Meet</li>
                        <li>Close any camera apps</li>
                        <li>Close screen recording software</li>
                        <li>Restart your computer if needed</li>
                    </ul>
                </div>
            `;
            break;
            
        default:
            troubleshooting = `
                <div style="padding: 20px;">
                    <h4 style="color: #b91c1c; margin-bottom: 15px;">⚠️ Camera Error</h4>
                    <p style="color: #647c70; margin-bottom: 15px;">Error type: ${errorType}</p>
                    <p style="color: #647c70;">Try these steps:</p>
                    <ol style="margin-left: 20px; color: #647c70;">
                        <li>Refresh the page and try again</li>
                        <li>Try a different browser (Chrome/Edge recommended)</li>
                        <li>Check browser console for detailed error</li>
                        <li>Restart your computer</li>
                    </ol>
                </div>
            `;
    }
    
    troubleshooting += `
        <div style="margin-top: 20px; text-align: center;">
            <button onclick="window.checkCamera()" 
                    style="background: #0d8b55; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; margin: 5px;">
                🔄 Retry Camera Check
            </button>
            <button onclick="testSimpleCameraFallback()" 
                    style="background: #c58613; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; margin: 5px;">
                🧪 Test Simple Camera
            </button>
        </div>
    `;
    
    preview.innerHTML = troubleshooting;
}

// Simple camera test fallback
async function testSimpleCameraFallback() {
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
        preview.innerHTML = `
            <div style="padding: 20px; text-align: center;">
                <h4 style="color: #b91c1c;">❌ Simple Camera Test Failed</h4>
                <p style="color: #647c70;">Error: ${error.name}</p>
                <button onclick="window.checkCamera()" 
                        style="background: #0d8b55; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; margin-top: 15px;">
                    🔄 Try Enhanced Check
                </button>
            </div>
        `;
    }
}

// Detect browser
function detectBrowser() {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('chrome') && !ua.includes('edg')) return 'chrome';
    if (ua.includes('edg')) return 'edge';
    if (ua.includes('firefox')) return 'firefox';
    if (ua.includes('safari') && !ua.includes('chrome')) return 'safari';
    return 'unknown';
}

// Initialize the patch
function initializeCameraFixPatch() {
    console.log('Initializing CareerBridge Camera Fix Patch...');
    
    // Patch the checkCamera function
    const patched = patchCheckCameraFunction();
    
    if (patched) {
        console.log('✅ Camera fix patch applied successfully');
        
        // Add enhanced functions to window
        window.showPermissionFixUI = showPermissionFixUI;
        window.showGeneralTroubleshooting = showGeneralTroubleshooting;
        window.testSimpleCameraFallback = testSimpleCameraFallback;
        window.detectBrowser = detectBrowser;
        
        // Check if we should auto-run camera check
        const cameraCheckStatus = document.getElementById('cameraCheckStatus');
        if (cameraCheckStatus && !cameraCheckStatus.classList.contains('ok')) {
            console.log('Camera not checked yet, consider auto-checking...');
            // Note: We don't auto-run to avoid permission popup without user action
        }
        
        return true;
    } else {
        console.error('❌ Failed to apply camera fix patch');
        return false;
    }
}

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeCameraFixPatch);
} else {
    initializeCameraFixPatch();
}

console.log('CareerBridge Assessment Camera Fix Patch loaded');