/* 
   CareerBridge AI-Based Exam Monitoring System
   This module handles face verification, multiple face detection, and mobile phone detection
   during online examinations.
*/

class ExamMonitoring {
    constructor(config = {}) {
        this.config = {
            apiUrl: 'http://localhost:5000',
            verificationInterval: 5000, // Verify every 5 seconds
            faceDetectionInterval: 1000, // Detect faces every second
            objectDetectionInterval: 2000, // Detect objects every 2 seconds
            faceVerificationThreshold: 0.6, // Minimum similarity score
            mobilePhoneConfidenceThreshold: 0.7, // Minimum confidence for mobile detection
            maxWarnings: 5, // Auto-flag after 5 warnings
            warningResetInterval: 30000, // Reset warning counter after 30s of clean monitoring
            enableAdvancedMobileDetection: true,
            enableTensorFlowDetection: true,
            ...config
        };
        
        this.state = {
            isMonitoring: false,
            isCameraActive: false,
            hasRegisteredFace: false,
            sessionId: null,
            assessmentId: null,
            videoStream: null,
            videoElement: null,
            canvas: null,
            context: null,
            faceDetectionModel: null,
            mobilePhoneDetector: null,
            objectDetectionModel: null,
            malpracticeSystem: null
        };
        
        this.init();
    }
    
    async init() {
        // Create hidden canvas for video processing
        this.canvas = document.createElement('canvas');
        this.context = this.canvas.getContext('2d');
        this.canvas.style.display = 'none';
        document.body.appendChild(this.canvas);
        
        // Create video element for mobile phone detection
        this.state.videoElement = document.createElement('video');
        this.state.videoElement.autoplay = true;
        this.state.videoElement.muted = true;
        this.state.videoElement.playsInline = true;
        this.state.videoElement.style.display = 'none';
        document.body.appendChild(this.state.videoElement);
        
        // Load mobile phone detector if enabled
        if (this.config.enableAdvancedMobileDetection) {
            await this.loadMobilePhoneDetector();
        }
        
        // Load malpractice warning system
        await this.loadMalpracticeSystem();
        
        // Generate session ID
        this.state.sessionId = this.generateSessionId();
        
        console.log('Exam Monitoring initialized');
    }
    
    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
    
    // Load mobile phone detector
    async loadMobilePhoneDetector() {
        try {
            // Check if MobilePhoneDetector class is available
            if (typeof MobilePhoneDetector !== 'undefined') {
                this.state.mobilePhoneDetector = new MobilePhoneDetector({
                    apiUrl: this.config.apiUrl,
                    detectionInterval: this.config.objectDetectionInterval,
                    confidenceThreshold: this.config.mobilePhoneConfidenceThreshold,
                    enableTensorFlow: this.config.enableTensorFlowDetection
                });
                console.log('Advanced Mobile Phone Detector loaded');
            } else {
                console.log('Using basic mobile phone detection');
            }
        } catch (error) {
            console.warn('Failed to load advanced mobile phone detector:', error);
        }
    }
    
    // Load malpractice warning system
    async loadMalpracticeSystem() {
        try {
            if (typeof MalpracticeWarningSystem !== 'undefined') {
                this.state.malpracticeSystem = new MalpracticeWarningSystem({
                    apiUrl: this.config.apiUrl,
                    maxWarnings: this.config.maxWarnings,
                    warningResetInterval: this.config.warningResetInterval
                });
                console.log('Malpractice Warning System loaded');
            } else {
                console.log('Using basic malpractice tracking');
            }
        } catch (error) {
            console.warn('Failed to load malpractice warning system:', error);
        }
    }
    
    // Start monitoring for an assessment
    async startMonitoring(assessmentId, options = {}) {
        if (this.state.isMonitoring) {
            console.warn('Monitoring already active');
            return false;
        }
        
        this.state.assessmentId = assessmentId;
        this.state.isMonitoring = true;
        
        try {
            // Request camera permission and start video stream
            await this.startCamera();
            
            // Initialize AI models (for demo, we'll use placeholder functions)
            await this.loadAIModels();
            
            // Start initial face registration
            await this.registerInitialFace();
            
            // Start monitoring intervals
            this.startMonitoringIntervals();
            
            // Start mobile phone detection if available
            if (this.state.mobilePhoneDetector && this.state.videoElement.srcObject) {
                await this.startMobilePhoneDetection();
            }
            
            // Start malpractice monitoring
            if (this.state.malpracticeSystem) {
                await this.state.malpracticeSystem.startMonitoring(assessmentId, options.assessmentName || 'Assessment');
            }
            
            // Initialize UI components
            this.initUI();
            
            console.log(`Monitoring started for assessment ${assessmentId}`);
            return true;
            
        } catch (error) {
            console.error('Failed to start monitoring:', error);
            this.stopMonitoring();
            throw error;
        }
    }
    
    // Start mobile phone detection
    async startMobilePhoneDetection() {
        if (!this.state.mobilePhoneDetector || !this.state.videoElement.srcObject) {
            return;
        }
        
        try {
            await this.state.mobilePhoneDetector.startDetection(
                this.state.videoElement,
                (detection) => this.handleMobilePhoneDetection(detection)
            );
            console.log('Mobile phone detection started');
        } catch (error) {
            console.error('Failed to start mobile phone detection:', error);
        }
    }
    
    // Stop monitoring
    stopMonitoring() {
        this.state.isMonitoring = false;
        
        // Stop all intervals
        if (this.verificationInterval) clearInterval(this.verificationInterval);
        if (this.faceDetectionInterval) clearInterval(this.faceDetectionInterval);
        if (this.objectDetectionInterval) clearInterval(this.objectDetectionInterval);
        
        // Stop mobile phone detector
        if (this.state.mobilePhoneDetector) {
            this.state.mobilePhoneDetector.stopDetection();
        }
        
        // Stop malpractice system
        if (this.state.malpracticeSystem) {
            this.state.malpracticeSystem.stopMonitoring();
        }
        
        // Stop camera
        if (this.state.videoStream) {
            this.state.videoStream.getTracks().forEach(track => track.stop());
            this.state.videoStream = null;
            this.state.isCameraActive = false;
        }
        
        // Clean up video element
        if (this.state.videoElement) {
            this.state.videoElement.pause();
            this.state.videoElement.srcObject = null;
        }
        
        // Remove UI
        this.removeUI();
        
        console.log('Monitoring stopped');
    }
    
    // Start camera
    async startCamera() {
        try {
            const constraints = {
                video: {
                    width: { ideal: 640 },
                    height: { ideal: 480 },
                    facingMode: 'user'
                },
                audio: false
            };
            
            this.state.videoStream = await navigator.mediaDevices.getUserMedia(constraints);
            this.state.isCameraActive = true;
            
            // Set up video element for mobile phone detection
            if (this.state.videoElement) {
                this.state.videoElement.srcObject = this.state.videoStream;
                await this.state.videoElement.play();
            }
            
            console.log('Camera access granted');
            return true;
            
        } catch (error) {
            console.error('Camera access denied:', error);
            throw new Error('Camera access is required for exam monitoring');
        }
    }
    
    // Load AI models (placeholder for demo)
    async loadAIModels() {
        // In a real implementation, load face-api.js or TensorFlow.js models
        console.log('Loading AI models (placeholder)');
        
        // For demo, we'll create placeholder models
        this.state.faceDetectionModel = {
            detectFaces: async (image) => {
                // Simulate face detection
                return [
                    {
                        descriptor: Array.from({length: 128}, () => Math.random()),
                        landmarks: [],
                        detection: {
                            box: { x: 100, y: 100, width: 200, height: 200 }
                        }
                    }
                ];
            },
            detectFaceCount: async (image) => {
                // Simulate face count (0-3 for demo)
                return Math.floor(Math.random() * 4);
            }
        };
        
        // Object detection will be handled by mobilePhoneDetector
        this.state.objectDetectionModel = {
            detectObjects: async (image) => {
                // Fallback to basic detection if mobilePhoneDetector is not available
                if (!this.state.mobilePhoneDetector) {
                    const objects = [];
                    
                    // 30% chance of mobile phone detection for demo
                    if (Math.random() < 0.3) {
                        objects.push({
                            class: 'mobile_phone',
                            confidence: 0.8 + Math.random() * 0.2,
                            bbox: [50, 50, 100, 100]
                        });
                    }
                    
                    return objects;
                }
                
                return []; // Mobile phone detector handles this separately
            }
        };
        
        return true;
    }
    
    // Register initial face
    async registerInitialFace() {
        try {
            // Capture face image
            const faceImage = await this.captureFaceImage();
            
            // Detect face descriptors
            const faces = await this.state.faceDetectionModel.detectFaces(faceImage);
            
            if (faces.length === 0) {
                throw new Error('No face detected. Please ensure your face is visible.');
            }
            
            // Store initial face data
            this.state.initialFace = {
                image: faceImage,
                descriptor: faces[0].descriptor,
                timestamp: new Date()
            };
            
            this.state.hasRegisteredFace = true;
            
            // Send to server
            const response = await this.sendFaceRegistration(faces[0].descriptor);
            
            if (response.success) {
                console.log('Face registered successfully');
                this.showFaceRegisteredUI();
                return true;
            } else {
                throw new Error('Face registration failed on server');
            }
            
        } catch (error) {
            console.error('Face registration error:', error);
            this.showError('Face Registration Failed', error.message);
            throw error;
        }
    }
    
    // Capture face image from video stream
    async captureFaceImage() {
        if (!this.state.videoStream) {
            throw new Error('Camera not active');
        }
        
        const video = document.createElement('video');
        video.srcObject = this.state.videoStream;
        await video.play();
        
        // Wait for video to be ready
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Set canvas dimensions to video dimensions
        this.canvas.width = video.videoWidth;
        this.canvas.height = video.videoHeight;
        
        // Draw video frame to canvas
        this.context.drawImage(video, 0, 0, this.canvas.width, this.canvas.height);
        
        // Convert to base64
        const base64Image = this.canvas.toDataURL('image/jpeg', 0.8);
        
        // Clean up
        video.pause();
        video.srcObject = null;
        
        return base64Image;
    }
    
    // Send face registration to server
    async sendFaceRegistration(descriptors) {
        const faceImage = await this.captureFaceImage();
        
        const formData = new FormData();
        formData.append('faceImage', this.dataURLtoBlob(faceImage));
        formData.append('assessmentId', this.state.assessmentId);
        formData.append('descriptors', JSON.stringify(descriptors));
        
        const token = localStorage.getItem('jwt');
        if (!token) {
            throw new Error('Authentication required');
        }
        
        const response = await fetch(`${this.config.apiUrl}/api/face/register`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });
        
        return await response.json();
    }
    
    // Start monitoring intervals
    startMonitoringIntervals() {
        // Face verification every 5 seconds
        this.verificationInterval = setInterval(async () => {
            await this.performFaceVerification();
        }, this.config.verificationInterval);
        
        // Face count monitoring every second
        this.faceDetectionInterval = setInterval(async () => {
            await this.monitorFaceCount();
        }, this.config.faceDetectionInterval);
        
        // Object detection every 2 seconds
        this.objectDetectionInterval = setInterval(async () => {
            await this.detectProhibitedObjects();
        }, this.config.objectDetectionInterval);
    }
    
    // Perform face verification
    async performFaceVerification() {
        try {
            if (!this.state.hasRegisteredFace) return;
            
            // Capture current image
            const image = await this.captureFaceImage();
            
            // Detect faces
            const faces = await this.state.faceDetectionModel.detectFaces(image);
            
            if (faces.length === 0) {
                // No face detected
                this.handleFaceNotVisible();
                return;
            }
            
            // Send verification to server
            const response = await this.sendFaceVerification(faces[0].descriptor, faces.length);
            
            if (response.violations && response.violations.length > 0) {
                response.violations.forEach(violation => {
                    this.handleViolation(violation.type, violation);
                });
            }
            
            // Update UI with verification status
            this.updateVerificationUI(response.verified, response.verificationScore);
            
        } catch (error) {
            console.error('Face verification error:', error);
        }
    }
    
    // Send face verification to server
    async sendFaceVerification(descriptors, faceCount) {
        const token = localStorage.getItem('jwt');
        if (!token) {
            throw new Error('Authentication required');
        }
        
        const response = await fetch(`${this.config.apiUrl}/api/face/verify`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                assessmentId: this.state.assessmentId,
                descriptors: JSON.stringify(descriptors),
                faceCount: faceCount
            })
        });
        
        return await response.json();
    }
    
    // Monitor face count
    async monitorFaceCount() {
        try {
            const image = await this.captureFaceImage();
            const faceCount = await this.state.faceDetectionModel.detectFaceCount(image);
            
            if (faceCount > 1) {
                this.handleMultipleFaces(faceCount);
            }
            
        } catch (error) {
            console.error('Face count monitoring error:', error);
        }
    }
    
    // Detect prohibited objects
    async detectProhibitedObjects() {
        try {
            // Mobile phone detection is handled by mobilePhoneDetector if available
            if (this.state.mobilePhoneDetector) {
                // The mobilePhoneDetector handles its own detection loop
                return;
            }
            
            // Fallback to basic detection
            const image = await this.captureFaceImage();
            const objects = await this.state.objectDetectionModel.detectObjects(image);
            
            for (const object of objects) {
                if (object.class === 'mobile_phone' && object.confidence >= this.config.mobilePhoneConfidenceThreshold) {
                    await this.handleMobilePhoneDetection(object);
                } else if (['book', 'notebook', 'headphone'].includes(object.class)) {
                    await this.handleUnauthorizedObject(object);
                }
            }
            
        } catch (error) {
            console.error('Object detection error:', error);
        }
    }
    
    // Handle face not visible
    handleFaceNotVisible() {
        // Use malpractice system if available
        if (this.state.malpracticeSystem) {
            this.state.malpracticeSystem.recordViolation('FACE_NOT_VISIBLE', {
                duration: 0
            });
            return;
        }
        
        const currentTime = Date.now();
        const lastWarning = this.state.lastWarningTime;
        
        // Don't spam warnings - only show if last warning was more than 10 seconds ago
        if (!lastWarning || (currentTime - lastWarning) > 10000) {
            this.showWarning('FACE_NOT_VISIBLE', {
                title: 'Face Not Visible',
                message: 'Please ensure your face is clearly visible in the camera frame.',
                level: 'LOW'
            });
        }
    }
    
    // Handle multiple faces
    handleMultipleFaces(faceCount) {
        // Use malpractice system if available
        if (this.state.malpracticeSystem) {
            this.state.malpracticeSystem.recordViolation('MULTIPLE_FACES', {
                count: faceCount
            });
            return;
        }
        
        this.showWarning('MULTIPLE_FACES', {
            title: 'Multiple Faces Detected',
            message: `Warning: ${faceCount} faces detected. Only one student is allowed during the examination.`,
            level: 'HIGH'
        });
        
        // Send to server
        this.sendMultipleFacesDetection(faceCount);
    }
    
    // Send multiple faces detection to server
    async sendMultipleFacesDetection(faceCount) {
        // This is handled in the face verification endpoint
        // But we could create a separate endpoint if needed
        console.log(`Multiple faces detected: ${faceCount}`);
    }
    
    // Handle mobile phone detection
    async handleMobilePhoneDetection(detection) {
        const imageSnippet = await this.captureImageSnippet(detection.bbox);
        
        try {
            const response = await this.sendMobilePhoneDetection(
                detection.confidence, 
                detection.bbox, 
                imageSnippet,
                detection.class
            );
            
            if (response.detected) {
                let title = 'Mobile Phone Detected';
                let message = 'Mobile phones are strictly prohibited during the examination.';
                
                if (detection.class !== 'mobile_phone') {
                    title = 'Unauthorized Object Detected';
                    message = `Prohibited object detected: ${detection.class}. Please remove it from view.`;
                }
                
                // Use malpractice system if available
                if (this.state.malpracticeSystem) {
                    this.state.malpracticeSystem.recordViolation(
                        detection.class === 'mobile_phone' ? 'MOBILE_PHONE' : 'UNAUTHORIZED_OBJECT',
                        {
                            confidence: detection.confidence,
                            objectType: detection.class
                        }
                    );
                } else {
                    this.showWarning('MOBILE_PHONE', {
                        title: title,
                        message: message,
                        level: 'HIGH'
                    });
                }
            }
            
        } catch (error) {
            console.error('Mobile phone detection reporting error:', error);
        }
    }
    
    // Send mobile phone detection to server
    async sendMobilePhoneDetection(confidence, coordinates, imageEvidence, objectType = 'mobile_phone') {
        const token = localStorage.getItem('jwt');
        if (!token) {
            throw new Error('Authentication required');
        }
        
        // Determine which endpoint to use based on object type
        const endpoint = objectType === 'mobile_phone' ? '/api/mobile/detect' : '/api/mobile/object';
        
        const response = await fetch(`${this.config.apiUrl}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                assessmentId: this.state.assessmentId,
                confidence: confidence,
                objectType: objectType,
                coordinates: {
                    x: coordinates[0],
                    y: coordinates[1],
                    width: coordinates[2],
                    height: coordinates[3]
                },
                imageEvidence: imageEvidence
            })
        });
        
        return await response.json();
    }
    
    // Handle unauthorized object
    async handleUnauthorizedObject(object) {
        const imageSnippet = await this.captureImageSnippet(object.bbox);
        
        try {
            const response = await this.sendUnauthorizedObjectDetection(
                object.class, 
                object.confidence, 
                object.bbox, 
                imageSnippet
            );
            
            if (response.detected) {
                this.showWarning('UNAUTHORIZED_OBJECT', {
                    title: 'Unauthorized Object Detected',
                    message: `Prohibited object detected: ${object.class}. Please remove it from view.`,
                    level: 'MEDIUM'
                });
                
                this.incrementWarning('other');
            }
            
        } catch (error) {
            console.error('Object detection reporting error:', error);
        }
    }
    
    // Send unauthorized object detection to server
    async sendUnauthorizedObjectDetection(objectType, confidence, coordinates, imageEvidence) {
        const token = localStorage.getItem('jwt');
        if (!token) {
            throw new Error('Authentication required');
        }
        
        const response = await fetch(`${this.config.apiUrl}/api/mobile/object`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                assessmentId: this.state.assessmentId,
                objectType: objectType,
                confidence: confidence,
                coordinates: {
                    x: coordinates[0],
                    y: coordinates[1],
                    width: coordinates[2],
                    height: coordinates[3]
                },
                imageEvidence: imageEvidence
            })
        });
        
        return await response.json();
    }
    
    // Capture image snippet from detected object area
    async captureImageSnippet(bbox) {
        if (!this.state.videoStream) return null;
        
        const video = document.createElement('video');
        video.srcObject = this.state.videoStream;
        await video.play();
        
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Create canvas for snippet
        const snippetCanvas = document.createElement('canvas');
        const snippetContext = snippetCanvas.getContext('2d');
        
        snippetCanvas.width = bbox[2];
        snippetCanvas.height = bbox[3];
        
        // Draw the specific region
        snippetContext.drawImage(
            video, 
            bbox[0], bbox[1], bbox[2], bbox[3],  // source
            0, 0, bbox[2], bbox[3]               // destination
        );
        
        const base64Snippet = snippetCanvas.toDataURL('image/jpeg', 0.8);
        
        // Clean up
        video.pause();
        video.srcObject = null;
        
        return base64Snippet;
    }
    
    // Handle violation
    handleViolation(type, data) {
        // Use malpractice system if available
        if (this.state.malpracticeSystem) {
            this.state.malpracticeSystem.recordViolation(type, data);
            return;
        }
        
        // Fallback to basic handling
        switch(type) {
            case 'FACE_MISMATCH':
                this.showWarning('FACE_MISMATCH', {
                    title: 'Identity Mismatch',
                    message: 'Different face detected! Please ensure only the registered student is attending.',
                    level: 'HIGH',
                    score: data.score
                });
                break;
                
            case 'MULTIPLE_FACES':
                this.showWarning('MULTIPLE_FACES', {
                    title: 'Multiple Faces Detected',
                    message: `Warning: ${data.count || 2} faces detected. Only one student is allowed during the examination.`,
                    level: 'HIGH'
                });
                break;
        }
    }
    
    // Handle auto-flagging (delegated to malpractice system)
    handleAutoFlagging() {
        // This is now handled by the malpractice warning system
        console.log('Auto-flagging handled by malpractice system');
    }
    
    // UI Methods
    initUI() {
        // Create status indicator
        this.createStatusIndicator();
        
        // Create camera preview
        this.createCameraPreview();
        
        // Warning counter is now handled by malpractice system
    }
    
    removeUI() {
        // Remove all UI elements created by this module
        const elements = [
            'exam-status-indicator',
            'exam-camera-preview',
            'face-registered-overlay'
        ];
        
        elements.forEach(id => {
            const element = document.getElementById(id);
            if (element) element.remove();
        });
        
        // Remove video element if it exists
        if (this.state.videoElement && this.state.videoElement.parentNode) {
            this.state.videoElement.parentNode.removeChild(this.state.videoElement);
        }
        
        // Dispose malpractice system
        if (this.state.malpracticeSystem) {
            this.state.malpracticeSystem.dispose();
        }
    }
    
    // Warning counter is now handled by malpractice system
    createWarningCounter() {
        // Empty - handled by malpractice warning system
    }
    
    updateWarningCounter() {
        // Empty - handled by malpractice warning system
    }
    
    createStatusIndicator() {
        const indicator = document.createElement('div');
        indicator.id = 'exam-status-indicator';
        indicator.innerHTML = '🟢 Monitoring Active';
        
        indicator.style.cssText = `
            position: fixed;
            top: 20px;
            left: 20px;
            background: #d1fae5;
            color: #065f46;
            padding: 10px 15px;
            border-radius: 20px;
            font-size: 12px;
            border: 1px solid #a7f3d0;
            z-index: 9998;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        `;
        
        document.body.appendChild(indicator);
    }
    
    createCameraPreview() {
        const preview = document.createElement('div');
        preview.id = 'exam-camera-preview';
        preview.innerHTML = `
            <div class="camera-preview-header">
                <span>📷 Exam Camera</span>
                <button onclick="examMonitoring.toggleCameraPreview()">×</button>
            </div>
            <video id="camera-feed" autoplay muted playsinline></video>
        `;
        
        preview.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            width: 200px;
            height: 150px;
            background: #1a1a1a;
            border-radius: 10px;
            overflow: hidden;
            z-index: 9997;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        `;
        
        const headerStyle = `
            background: rgba(0,0,0,0.7);
            color: white;
            padding: 5px 10px;
            font-size: 11px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        `;
        
        const buttonStyle = `
            background: none;
            border: none;
            color: white;
            cursor: pointer;
            font-size: 16px;
        `;
        
        document.body.appendChild(preview);
        
        // Add video feed
        setTimeout(() => {
            const video = document.getElementById('camera-feed');
            if (video && this.state.videoStream) {
                video.srcObject = this.state.videoStream;
                video.style.cssText = 'width: 100%; height: calc(100% - 25px); object-fit: cover;';
            }
        }, 100);
    }
    
    toggleCameraPreview() {
        const preview = document.getElementById('exam-camera-preview');
        if (preview) {
            preview.style.display = preview.style.display === 'none' ? 'block' : 'none';
        }
    }
    
    showFaceRegisteredUI() {
        const overlay = document.createElement('div');
        overlay.id = 'face-registered-overlay';
        overlay.innerHTML = `
            <div class="face-registered-modal">
                <h2>✅ Face Registered Successfully</h2>
                <p>Your face has been registered for exam monitoring.</p>
                <p>You may now begin your examination.</p>
                <button onclick="document.getElementById('face-registered-overlay').remove()">Continue</button>
            </div>
        `;
        
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(13, 139, 85, 0.95);
            color: white;
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 10000;
        `;
        
        const modalStyle = `
            background: white;
            color: #163d2d;
            padding: 30px;
            border-radius: 10px;
            text-align: center;
            max-width: 400px;
        `;
        
        const buttonStyle = `
            background: #0d8b55;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 5px;
            margin-top: 20px;
            cursor: pointer;
        `;
        
        document.body.appendChild(overlay);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (document.getElementById('face-registered-overlay')) {
                document.getElementById('face-registered-overlay').remove();
            }
        }, 5000);
    }
    
    updateVerificationUI(verified, score) {
        // Update status indicator color based on verification
        const indicator = document.getElementById('exam-status-indicator');
        if (indicator) {
            if (verified) {
                indicator.innerHTML = `🟢 Verified (${(score * 100).toFixed(0)}%)`;
                indicator.style.background = '#d1fae5';
                indicator.style.color = '#065f46';
            } else {
                indicator.innerHTML = `⚠️ Verification Failed (${(score * 100).toFixed(0)}%)`;
                indicator.style.background = '#fef3c7';
                indicator.style.color = '#92400e';
            }
        }
    }
    
    showWarning(type, data) {
        const warningId = `warning-${type}-${Date.now()}`;
        const warning = document.createElement('div');
        warning.id = warningId;
        warning.className = 'malpractice-warning';
        
        const levelColors = {
            'LOW': '#fef3c7',
            'MEDIUM': '#fef3c7',
            'HIGH': '#fef2f2',
            'CRITICAL': '#fee2e2'
        };
        
        const levelBorders = {
            'LOW': '#fbbf24',
            'MEDIUM': '#f59e0b',
            'HIGH': '#ef4444',
            'CRITICAL': '#dc2626'
        };
        
        warning.innerHTML = `
            <h4>⚠️ ${data.title}</h4>
            <p>${data.message}</p>
            ${data.score ? `<p class="warning-meta">Similarity score: ${(data.score * 100).toFixed(2)}%</p>` : ''}
            <p class="warning-meta">${new Date().toLocaleTimeString()}</p>
        `;
        
        warning.style.cssText = `
            position: fixed;
            top: 70px;
            right: 20px;
            background: ${levelColors[data.level] || '#fef2f2'};
            border: 1px solid ${levelBorders[data.level] || '#f5c6c6'};
            border-left: 4px solid ${levelBorders[data.level] || '#ef4444'};
            border-radius: 8px;
            padding: 15px 20px;
            max-width: 400px;
            z-index: 9999;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            animation: slideInRight 0.3s ease-out;
        `;
        
        document.body.appendChild(warning);
        
        // Auto-remove after 10 seconds
        setTimeout(() => {
            const element = document.getElementById(warningId);
            if (element) element.remove();
        }, 10000);
    }
    
    showCriticalWarning(data) {
        const warning = document.createElement('div');
        warning.id = 'critical-warning';
        warning.className = 'malpractice-warning critical';
        
        warning.innerHTML = `
            <h4>🚨 ${data.title}</h4>
            <p style="font-weight: bold;">${data.message}</p>
            <p class="warning-meta">This incident will be reviewed by administrators.</p>
        `;
        
        warning.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: #fee2e2;
            border: 2px solid #dc2626;
            border-radius: 10px;
            padding: 20px 30px;
            max-width: 500px;
            z-index: 10001;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            text-align: center;
        `;
        
        document.body.appendChild(warning);
        
        // Don't auto-remove critical warnings
    }
    
    showError(title, message) {
        alert(`❌ ${title}\n\n${message}`);
    }
    
    // Utility Methods
    dataURLtoBlob(dataURL) {
        const parts = dataURL.split(';base64,');
        const contentType = parts[0].split(':')[1];
        const raw = window.atob(parts[1]);
        const rawLength = raw.length;
        const uInt8Array = new Uint8Array(rawLength);
        
        for (let i = 0; i < rawLength; ++i) {
            uInt8Array[i] = raw.charCodeAt(i);
        }
        
        return new Blob([uInt8Array], { type: contentType });
    }
}

// Create global instance
const examMonitoring = new ExamMonitoring();