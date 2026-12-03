// Camera Diagnostic Script
// Run this in browser console to diagnose camera issues

async function diagnoseCamera() {
    console.log('=== CareerBridge Camera Diagnostic ===');
    console.log('Timestamp:', new Date().toLocaleString());
    console.log('Browser:', navigator.userAgent);
    console.log('Platform:', navigator.platform);
    console.log('URL:', window.location.href);
    
    // Check 1: MediaDevices API
    console.log('\n1. Checking MediaDevices API...');
    if (!navigator.mediaDevices) {
        console.error('❌ navigator.mediaDevices is NOT available');
        console.error('This browser may not support camera access');
        return false;
    }
    console.log('✅ navigator.mediaDevices is available');
    
    // Check 2: enumerateDevices
    console.log('\n2. Checking available devices...');
    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        console.log(`Found ${videoDevices.length} video device(s):`);
        videoDevices.forEach((device, index) => {
            console.log(`  ${index + 1}. ${device.label || 'Unlabeled camera'} (ID: ${device.deviceId})`);
        });
        
        if (videoDevices.length === 0) {
            console.error('❌ No video input devices found');
            return false;
        }
    } catch (error) {
        console.error('❌ Failed to enumerate devices:', error);
        return false;
    }
    
    // Check 3: Permission status
    console.log('\n3. Checking camera permission status...');
    try {
        const permissionStatus = await navigator.permissions.query({ name: 'camera' });
        console.log(`Camera permission state: ${permissionStatus.state}`);
        
        if (permissionStatus.state === 'denied') {
            console.error('❌ Camera permission is DENIED');
            console.log('To fix: Click the camera icon in the address bar and select "Allow"');
            return false;
        } else if (permissionStatus.state === 'prompt') {
            console.log('⚠️ Camera permission will be requested when needed');
        } else {
            console.log('✅ Camera permission is GRANTED');
        }
    } catch (error) {
        console.warn('⚠️ Cannot query permission status:', error.message);
    }
    
    // Check 4: Test getUserMedia with simple constraints
    console.log('\n4. Testing getUserMedia with simple constraints...');
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
        });
        
        console.log('✅ getUserMedia SUCCESSFUL!');
        console.log(`Stream active: ${stream.active}`);
        
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
            const settings = videoTrack.getSettings();
            console.log(`Video track: ${settings.width}x${settings.height} @ ${settings.frameRate || 'N/A'}fps`);
            console.log(`Track label: ${videoTrack.label}`);
            console.log(`Track readyState: ${videoTrack.readyState}`);
        }
        
        // Clean up
        stream.getTracks().forEach(track => track.stop());
        console.log('✅ Test completed successfully');
        return true;
        
    } catch (error) {
        console.error(`❌ getUserMedia FAILED: ${error.name}`);
        console.error(`Error message: ${error.message}`);
        
        // Provide specific troubleshooting
        switch(error.name) {
            case 'NotAllowedError':
                console.error('\n=== TROUBLESHOOTING ===');
                console.error('1. Click the camera icon in the browser address bar');
                console.error('2. Select "Always allow" for localhost:5000');
                console.error('3. Refresh the page and try again');
                break;
            case 'NotFoundError':
                console.error('\n=== TROUBLESHOOTING ===');
                console.error('1. Check if a camera is connected to your computer');
                console.error('2. For laptops: ensure camera is not disabled');
                console.error('3. Check Device Manager for camera issues');
                break;
            case 'NotReadableError':
                console.error('\n=== TROUBLESHOOTING ===');
                console.error('1. Another application is using the camera');
                console.error('2. Close Zoom, Teams, Skype, etc.');
                console.error('3. Restart browser and try again');
                break;
            case 'OverconstrainedError':
                console.error('\n=== TROUBLESHOOTING ===');
                console.error('1. Camera constraints cannot be met');
                console.error('2. Trying with simpler constraints...');
                // Try even simpler
                try {
                    const fallbackStream = await navigator.mediaDevices.getUserMedia({
                        video: { facingMode: 'user' },
                        audio: false
                    });
                    console.log('✅ Fallback constraints worked!');
                    fallbackStream.getTracks().forEach(track => track.stop());
                } catch (fallbackError) {
                    console.error(`❌ Fallback also failed: ${fallbackError.name}`);
                }
                break;
            default:
                console.error('\n=== TROUBLESHOOTING ===');
                console.error('Unknown error. Try:');
                console.error('1. Restart your browser');
                console.error('2. Check browser camera settings');
                console.error('3. Try a different browser (Chrome/Firefox)');
        }
        return false;
    }
}

async function testCareerBridgeCamera() {
    console.log('\n5. Testing CareerBridge specific implementation...');
    
    // Check if assessment.js functions are available
    if (typeof checkCamera === 'function') {
        console.log('✅ checkCamera function is available');
        
        // Mock the UI elements if they don't exist
        const mockElements = [
            'cameraCheckPreview',
            'cameraCheckStatus',
            'checkCameraBtn',
            'consentCheckbox',
            'startAssessmentBtn'
        ];
        
        let missingElements = [];
        mockElements.forEach(id => {
            if (!document.getElementById(id)) {
                missingElements.push(id);
                // Create mock element
                const el = document.createElement('div');
                el.id = id;
                if (id === 'cameraCheckPreview') {
                    el.style.width = '300px';
                    el.style.height = '200px';
                    el.style.background = '#ccc';
                }
                if (id === 'checkCameraBtn') {
                    el.textContent = 'Test Button';
                }
                document.body.appendChild(el);
                console.log(`⚠️ Created mock element: ${id}`);
            }
        });
        
        if (missingElements.length > 0) {
            console.log(`⚠️ Created ${missingElements.length} mock UI elements`);
        }
        
        // Try to run the checkCamera function
        try {
            console.log('Attempting to run checkCamera()...');
            const result = await checkCamera();
            console.log(`checkCamera() returned: ${result}`);
            return result;
        } catch (error) {
            console.error(`❌ checkCamera() failed: ${error.message}`);
            console.error(error.stack);
            return false;
        }
    } else {
        console.error('❌ checkCamera function is NOT available');
        console.log('Make sure assessment.js is loaded on the page');
        return false;
    }
}

// Run diagnostics
console.log('To run diagnostics, call: diagnoseCamera()');
console.log('To test CareerBridge implementation, call: testCareerBridgeCamera()');
console.log('\nOr run full test:');
console.log('async function fullTest() {');
console.log('  await diagnoseCamera();');
console.log('  await testCareerBridgeCamera();');
console.log('}');
console.log('fullTest();');

// Export functions
window.diagnoseCamera = diagnoseCamera;
window.testCareerBridgeCamera = testCareerBridgeCamera;