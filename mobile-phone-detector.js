/*
   Mobile Phone Detection Module for CareerBridge
   Uses TensorFlow.js and COCO-SSD model for object detection
   Falls back to computer vision techniques if TensorFlow.js is not available
*/

class MobilePhoneDetector {
    constructor(config = {}) {
        this.config = {
            apiUrl: 'http://localhost:5000',
            detectionInterval: 2000, // Detect every 2 seconds
            confidenceThreshold: 0.7, // Minimum confidence for mobile phone detection
            cooldownPeriod: 30000, // 30 seconds cooldown for same detection
            modelType: 'tfjs-cocossd', // 'tfjs-cocossd', 'tfjs-mobilenet', 'cv-only'
            enableTensorFlow: true,
            ...config
        };
        
        this.state = {
            isInitialized: false,
            isDetecting: false,
            tfModel: null,
            cocoModel: null,
            lastDetectionTime: 0,
            detectionHistory: [],
            prohibitedObjects: [
                'cell phone',
                'mobile phone',
                'smartphone',
                'book',
                'notebook',
                'paper',
                'headphones',
                'earphone',
                'earbud',
                'calculator',
                'electronic device',
                'laptop'
            ],
            cooldownMap: new Map() // Track cooldowns per object type
        };
        
        this.init();
    }
    
    async init() {
        console.log('Initializing Mobile Phone Detector...');
        
        try {
            // Try to load TensorFlow.js if enabled
            if (this.config.enableTensorFlow && this.config.modelType.includes('tfjs')) {
                await this.loadTensorFlowModel();
            }
            
            // Create canvas for image processing
            this.canvas = document.createElement('canvas');
            this.canvas.style.display = 'none';
            document.body.appendChild(this.canvas);
            
            this.state.isInitialized = true;
            console.log('Mobile Phone Detector initialized successfully');
            
        } catch (error) {
            console.warn('Failed to initialize TensorFlow.js model:', error);
            console.log('Falling back to computer vision detection');
            this.state.isInitialized = true; // Still initialized for CV detection
        }
    }
    
    // Load TensorFlow.js model
    async loadTensorFlowModel() {
        // Check if TensorFlow.js is available
        if (typeof tf === 'undefined') {
            console.log('TensorFlow.js not loaded, loading from CDN...');
            await this.loadTensorFlowScript();
        }
        
        // Check if COCO-SSD is available
        if (typeof cocoSsd === 'undefined') {
            console.log('COCO-SSD not loaded, loading from CDN...');
            await this.loadCocoSsdScript();
        }
        
        try {
            console.log('Loading COCO-SSD model...');
            this.state.cocoModel = await cocoSsd.load();
            console.log('COCO-SSD model loaded successfully');
            
        } catch (error) {
            console.error('Failed to load COCO-SSD model:', error);
            throw error;
        }
    }
    
    // Load TensorFlow.js script dynamically
    loadTensorFlowScript() {
        return new Promise((resolve, reject) => {
            if (typeof tf !== 'undefined') {
                resolve();
                return;
            }
            
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@latest';
            script.onload = () => {
                console.log('TensorFlow.js loaded');
                resolve();
            };
            script.onerror = (error) => {
                console.error('Failed to load TensorFlow.js:', error);
                reject(new Error('Failed to load TensorFlow.js'));
            };
            document.head.appendChild(script);
        });
    }
    
    // Load COCO-SSD script dynamically
    loadCocoSsdScript() {
        return new Promise((resolve, reject) => {
            if (typeof cocoSsd !== 'undefined') {
                resolve();
                return;
            }
            
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@latest';
            script.onload = () => {
                console.log('COCO-SSD loaded');
                resolve();
            };
            script.onerror = (error) => {
                console.error('Failed to load COCO-SSD:', error);
                reject(new Error('Failed to load COCO-SSD'));
            };
            document.head.appendChild(script);
        });
    }
    
    // Start mobile phone detection
    async startDetection(videoElement, onDetectionCallback) {
        if (!this.state.isInitialized) {
            console.error('Mobile Phone Detector not initialized');
            return false;
        }
        
        if (!videoElement || !videoElement.srcObject) {
            console.error('No video stream available');
            return false;
        }
        
        this.state.videoElement = videoElement;
        this.state.onDetectionCallback = onDetectionCallback;
        this.state.isDetecting = true;
        
        console.log('Mobile phone detection started');
        
        // Start detection loop
        this.detectionLoop();
        
        return true;
    }
    
    // Stop detection
    stopDetection() {
        this.state.isDetecting = false;
        if (this.detectionInterval) {
            clearInterval(this.detectionInterval);
        }
        console.log('Mobile phone detection stopped');
    }
    
    // Main detection loop
    async detectionLoop() {
        if (!this.state.isDetecting) return;
        
        try {
            // Capture current frame
            const imageData = await this.captureFrame();
            
            // Detect objects using appropriate method
            let detections = [];
            
            if (this.state.cocoModel) {
                // Use TensorFlow.js COCO-SSD
                detections = await this.detectWithTensorFlow(imageData);
            } else {
                // Use computer vision fallback
                detections = await this.detectWithComputerVision(imageData);
            }
            
            // Process detections
            const prohibitedDetections = this.filterProhibitedObjects(detections);
            
            // Trigger callbacks for each detection
            for (const detection of prohibitedDetections) {
                if (this.isInCooldown(detection.class)) {
                    console.log(`Skipping ${detection.class} detection - in cooldown`);
                    continue;
                }
                
                // Call the callback
                if (this.state.onDetectionCallback) {
                    this.state.onDetectionCallback(detection);
                }
                
                // Set cooldown
                this.setCooldown(detection.class);
                
                // Log detection
                this.logDetection(detection);
            }
            
        } catch (error) {
            console.error('Detection loop error:', error);
        }
        
        // Schedule next detection
        if (this.state.isDetecting) {
            setTimeout(() => this.detectionLoop(), this.config.detectionInterval);
        }
    }
    
    // Capture frame from video
    async captureFrame() {
        const video = this.state.videoElement;
        if (!video) throw new Error('No video element');
        
        // Ensure canvas dimensions match video
        this.canvas.width = video.videoWidth || 640;
        this.canvas.height = video.videoHeight || 480;
        
        const ctx = this.canvas.getContext('2d');
        
        // Draw video frame to canvas
        ctx.drawImage(video, 0, 0, this.canvas.width, this.canvas.height);
        
        return {
            canvas: this.canvas,
            context: ctx,
            width: this.canvas.width,
            height: this.canvas.height,
            imageData: ctx.getImageData(0, 0, this.canvas.width, this.canvas.height)
        };
    }
    
    // Detect objects using TensorFlow.js COCO-SSD
    async detectWithTensorFlow(imageData) {
        try {
            const predictions = await this.state.cocoModel.detect(imageData.canvas);
            
            return predictions.map(pred => ({
                class: pred.class,
                confidence: pred.score,
                bbox: [pred.bbox[0], pred.bbox[1], pred.bbox[2], pred.bbox[3]],
                method: 'tensorflow'
            }));
            
        } catch (error) {
            console.error('TensorFlow detection error:', error);
            return [];
        }
    }
    
    // Detect objects using computer vision techniques (fallback)
    async detectWithComputerVision(imageData) {
        const detections = [];
        const { width, height, imageData: data } = imageData;
        
        // Detect rectangular shapes (common for mobile phones)
        const rectangles = this.detectRectangularShapes(data, width, height);
        
        // Detect electronic device patterns
        const electronicPatterns = this.detectElectronicPatterns(data, width, height);
        
        // Combine detections
        detections.push(...rectangles, ...electronicPatterns);
        
        return detections;
    }
    
    // Detect rectangular shapes (mobile phones, books, etc.)
    detectRectangularShapes(imageData, width, height) {
        const detections = [];
        const edgeThreshold = 50;
        
        // Simplified edge detection for demo
        // In real implementation, use proper edge detection algorithms
        
        // Look for rectangular patterns in the image
        const gridSize = 10;
        const gridWidth = Math.floor(width / gridSize);
        const gridHeight = Math.floor(height / gridSize);
        
        // Analyze grid for potential rectangular objects
        for (let gy = 0; gy < gridHeight; gy++) {
            for (let gx = 0; gx < gridWidth; gx++) {
                const x = gx * gridSize;
                const y = gy * gridSize;
                
                // Calculate brightness variance in this grid cell
                const brightness = this.calculateGridBrightness(imageData, x, y, gridSize);
                
                // If brightness indicates a solid object (not background)
                if (brightness.variance > 100 && brightness.mean < 200) {
                    // Check for rectangular shape by examining surrounding cells
                    const shapeScore = this.evaluateRectangularShape(imageData, x, y, gridSize, gridWidth, gridHeight);
                    
                    if (shapeScore > 0.6) {
                        detections.push({
                            class: 'rectangular_object',
                            confidence: shapeScore * 0.7, // Lower confidence for CV detection
                            bbox: [x, y, gridSize * 3, gridSize * 4], // Estimate size
                            method: 'computer_vision'
                        });
                    }
                }
            }
        }
        
        return detections;
    }
    
    // Detect electronic device patterns (screen glow, LED lights)
    detectElectronicPatterns(imageData, width, height) {
        const detections = [];
        
        // Look for bright rectangular areas (screens)
        const screenCandidates = this.detectScreenGlow(imageData, width, height);
        detections.push(...screenCandidates);
        
        // Look for small bright spots (LED indicators)
        const ledCandidates = this.detectLEDLights(imageData, width, height);
        detections.push(...ledCandidates);
        
        return detections;
    }
    
    // Detect screen glow (bright rectangular areas)
    detectScreenGlow(imageData, width, height) {
        const detections = [];
        const data = imageData.data;
        
        // Scan for bright areas with specific patterns
        const scanStep = 20;
        const minBrightness = 180;
        
        for (let y = 0; y < height; y += scanStep) {
            for (let x = 0; x < width; x += scanStep) {
                const pixelIndex = (y * width + x) * 4;
                const r = data[pixelIndex];
                const g = data[pixelIndex + 1];
                const b = data[pixelIndex + 2];
                const brightness = (r + g + b) / 3;
                
                if (brightness > minBrightness) {
                    // Found a bright pixel, check surrounding area
                    const region = this.examineRegion(imageData, x, y, 40, 60);
                    
                    if (region.isRectangular && region.brightnessVariance < 50) {
                        detections.push({
                            class: 'screen_glow',
                            confidence: 0.6,
                            bbox: [x - 20, y - 30, 40, 60],
                            method: 'computer_vision'
                        });
                    }
                }
            }
        }
        
        return detections;
    }
    
    // Detect LED lights (small bright spots)
    detectLEDLights(imageData, width, height) {
        const detections = [];
        const data = imageData.data;
        const ledSize = 5;
        
        // Scan for very bright small spots
        for (let y = ledSize; y < height - ledSize; y += ledSize) {
            for (let x = ledSize; x < width - ledSize; x += ledSize) {
                let totalBrightness = 0;
                let maxBrightness = 0;
                
                // Check small area
                for (let dy = -ledSize; dy <= ledSize; dy++) {
                    for (let dx = -ledSize; dx <= ledSize; dx++) {
                        const pixelX = x + dx;
                        const pixelY = y + dy;
                        
                        if (pixelX >= 0 && pixelX < width && pixelY >= 0 && pixelY < height) {
                            const pixelIndex = (pixelY * width + pixelX) * 4;
                            const r = data[pixelIndex];
                            const g = data[pixelIndex + 1];
                            const b = data[pixelIndex + 2];
                            const brightness = (r + g + b) / 3;
                            
                            totalBrightness += brightness;
                            maxBrightness = Math.max(maxBrightness, brightness);
                        }
                    }
                }
                
                const avgBrightness = totalBrightness / ((ledSize * 2 + 1) ** 2);
                
                // LED lights are typically very bright points
                if (maxBrightness > 240 && avgBrightness > 200) {
                    detections.push({
                        class: 'led_light',
                        confidence: 0.5,
                        bbox: [x - ledSize, y - ledSize, ledSize * 2, ledSize * 2],
                        method: 'computer_vision'
                    });
                }
            }
        }
        
        return detections;
    }
    
    // Helper: Calculate brightness in a grid cell
    calculateGridBrightness(imageData, x, y, size) {
        const data = imageData.data;
        const width = imageData.width;
        let total = 0;
        let count = 0;
        let min = 255;
        let max = 0;
        
        for (let dy = 0; dy < size && (y + dy) < imageData.height; dy++) {
            for (let dx = 0; dx < size && (x + dx) < imageData.width; dx++) {
                const pixelIndex = ((y + dy) * width + (x + dx)) * 4;
                const r = data[pixelIndex];
                const g = data[pixelIndex + 1];
                const b = data[pixelIndex + 2];
                const brightness = (r + g + b) / 3;
                
                total += brightness;
                count++;
                min = Math.min(min, brightness);
                max = Math.max(max, brightness);
            }
        }
        
        return {
            mean: total / count,
            variance: max - min,
            count: count
        };
    }
    
    // Helper: Evaluate if a region has rectangular shape
    evaluateRectangularShape(imageData, centerX, centerY, cellSize, gridWidth, gridHeight) {
        // Simplified rectangular shape evaluation
        // In real implementation, use proper shape detection
        
        let edgeCount = 0;
        let totalCells = 0;
        
        // Check surrounding cells
        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                const x = centerX + dx * cellSize;
                const y = centerY + dy * cellSize;
                
                if (x >= 0 && x < imageData.width && y >= 0 && y < imageData.height) {
                    totalCells++;
                    
                    // Simple edge detection (brightness difference)
                    const brightness = this.calculateGridBrightness(imageData, x, y, cellSize);
                    
                    if (brightness.variance > 50) {
                        edgeCount++;
                    }
                }
            }
        }
        
        // More edges = more likely to be a defined shape
        return edgeCount / totalCells;
    }
    
    // Helper: Examine a region of the image
    examineRegion(imageData, centerX, centerY, width, height) {
        const startX = Math.max(0, centerX - width / 2);
        const startY = Math.max(0, centerY - height / 2);
        const endX = Math.min(imageData.width, centerX + width / 2);
        const endY = Math.min(imageData.height, centerY + height / 2);
        
        let totalBrightness = 0;
        let pixelCount = 0;
        let minBrightness = 255;
        let maxBrightness = 0;
        
        const data = imageData.data;
        const imgWidth = imageData.width;
        
        for (let y = startY; y < endY; y++) {
            for (let x = startX; x < endX; x++) {
                const pixelIndex = (y * imgWidth + x) * 4;
                const r = data[pixelIndex];
                const g = data[pixelIndex + 1];
                const b = data[pixelIndex + 2];
                const brightness = (r + g + b) / 3;
                
                totalBrightness += brightness;
                pixelCount++;
                minBrightness = Math.min(minBrightness, brightness);
                maxBrightness = Math.max(maxBrightness, brightness);
            }
        }
        
        const meanBrightness = totalBrightness / pixelCount;
        const brightnessVariance = maxBrightness - minBrightness;
        
        // Check if region is roughly rectangular by comparing width/height ratios
        const regionWidth = endX - startX;
        const regionHeight = endY - startY;
        const aspectRatio = Math.max(regionWidth, regionHeight) / Math.min(regionWidth, regionHeight);
        const isRectangular = aspectRatio > 1.2 && aspectRatio < 3; // Typical screen aspect ratios
        
        return {
            meanBrightness,
            brightnessVariance,
            isRectangular,
            aspectRatio,
            bounds: [startX, startY, regionWidth, regionHeight]
        };
    }
    
    // Filter detected objects to only include prohibited ones
    filterProhibitedObjects(detections) {
        return detections.filter(detection => {
            // Check if detection class matches prohibited objects
            const normalizedClass = detection.class.toLowerCase();
            
            for (const prohibited of this.state.prohibitedObjects) {
                if (normalizedClass.includes(prohibited.toLowerCase()) || 
                    prohibited.toLowerCase().includes(normalizedClass)) {
                    return true;
                }
            }
            
            // Also include computer vision detections
            if (detection.method === 'computer_vision' && 
                detection.confidence >= this.config.confidenceThreshold) {
                return true;
            }
            
            return false;
        }).map(detection => {
            // Normalize class names
            let normalizedClass = detection.class.toLowerCase();
            
            if (normalizedClass.includes('cell') || normalizedClass.includes('mobile') || normalizedClass.includes('phone')) {
                normalizedClass = 'mobile_phone';
            } else if (normalizedClass.includes('book') || normalizedClass.includes('paper') || normalizedClass.includes('notebook')) {
                normalizedClass = 'book';
            } else if (normalizedClass.includes('head') || normalizedClass.includes('ear')) {
                normalizedClass = 'headphones';
            }
            
            return {
                ...detection,
                class: normalizedClass,
                timestamp: Date.now()
            };
        });
    }
    
    // Check if an object type is in cooldown
    isInCooldown(objectClass) {
        const lastDetection = this.state.cooldownMap.get(objectClass);
        if (!lastDetection) return false;
        
        const timeSinceLastDetection = Date.now() - lastDetection;
        return timeSinceLastDetection < this.config.cooldownPeriod;
    }
    
    // Set cooldown for an object type
    setCooldown(objectClass) {
        this.state.cooldownMap.set(objectClass, Date.now());
        
        // Clean up old cooldowns periodically
        setTimeout(() => {
            const now = Date.now();
            for (const [key, timestamp] of this.state.cooldownMap.entries()) {
                if (now - timestamp > this.config.cooldownPeriod * 2) {
                    this.state.cooldownMap.delete(key);
                }
            }
        }, this.config.cooldownPeriod);
    }
    
    // Log detection for debugging
    logDetection(detection) {
        this.state.detectionHistory.push({
            ...detection,
            timestamp: new Date().toISOString()
        });
        
        // Keep only recent history
        if (this.state.detectionHistory.length > 100) {
            this.state.detectionHistory = this.state.detectionHistory.slice(-50);
        }
        
        console.log(`Detected: ${detection.class} (${Math.round(detection.confidence * 100)}%)`);
    }
    
    // Get detection statistics
    getStats() {
        const now = Date.now();
        const lastHour = now - 3600000;
        const recentDetections = this.state.detectionHistory.filter(
            d => new Date(d.timestamp).getTime() > lastHour
        );
        
        const stats = {
            totalDetections: this.state.detectionHistory.length,
            recentDetections: recentDetections.length,
            byClass: {},
            byMethod: {}
        };
        
        // Count by class
        for (const detection of recentDetections) {
            stats.byClass[detection.class] = (stats.byClass[detection.class] || 0) + 1;
            stats.byMethod[detection.method] = (stats.byMethod[detection.method] || 0) + 1;
        }
        
        return stats;
    }
    
    // Clean up resources
    dispose() {
        this.stopDetection();
        
        if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
        }
        
        // Unload TensorFlow model if loaded
        if (this.state.cocoModel) {
            try {
                this.state.cocoModel.dispose();
            } catch (error) {
                console.warn('Error disposing TensorFlow model:', error);
            }
        }
        
        this.state.isInitialized = false;
        console.log('Mobile Phone Detector disposed');
    }
}

// Create global instance
const mobilePhoneDetector = new MobilePhoneDetector();

// Export for use
window.MobilePhoneDetector = MobilePhoneDetector;
window.mobilePhoneDetector = mobilePhoneDetector;