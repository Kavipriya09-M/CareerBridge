# Camera Debug Steps - MUST FOLLOW

## Step 1: Test Basic Camera (2 minutes)

Open this test file first to verify your browser camera works:
```
http://localhost:5000/student/camera_test_simple.html
```

1. Click "Check Camera"
2. Grant camera permission when prompted
3. **EXPECTED**: Live camera video appears
4. **IF THIS FAILS**: Your browser/camera has issues unrelated to our code

---

## Step 2: Test Assessment Page (5 minutes)

Open the actual assessment page:
```
http://localhost:5000/student/student-assessment.html?taskId=TEST123
```

### Open Browser Console FIRST!
**CRITICAL**: Open Developer Tools (F12) and go to Console tab BEFORE clicking anything

### Expected Console Output on Page Load:
```
🚀 Loading assessment_fixed.js...
📦 IIFE starting...
🔗 API_URL: http://localhost:5000
... (more logs)
📢 Exposing functions to window...
✅ Functions exposed. window.checkCamera type: function
✅ CareerBridge Assessment Engine (Fixed) loaded successfully
```

**IF YOU DON'T SEE THESE LOGS**: JavaScript file is not loading or has syntax errors

---

## Step 3: Click "Check Camera" Button

Click the "🎥 Check Camera" button and watch the console

### Expected Console Output:
```
🎥 ========== CHECK CAMERA BUTTON CLICKED ==========
Function checkCamera() is executing...
Elements found: { preview: true, statusEl: true, btn: true }
✅ All required elements found, proceeding...
Requesting camera access...
Camera access granted, stream active: true
Video playback started successfully
Camera check completed successfully
```

### What You Should See in UI:
1. Button text changes to "⏳ Checking camera..."
2. Status shows "Requesting camera access..."
3. Browser prompts for camera permission
4. After granting: Live video appears in preview box
5. Button text changes to "🎥 Camera Connected ✓"
6. Status shows "Camera verified and ready" with green dot

---

## Step 4: Check Consent and Start Button

1. Check the consent checkbox
2. **EXPECTED**: "Start Assessment" button becomes enabled (not grayed out)
3. **Console should show**: `Start Assessment button enabled`

---

## Troubleshooting

### Problem: "Check Camera" button does nothing
**Check Console For:**
- Is `window.checkCamera type: function` shown? → NO = Script not loading
- Click button, is `CHECK CAMERA BUTTON CLICKED` shown? → NO = onclick not wired correctly

**Fix**: Check if another script is overwriting window.checkCamera

### Problem: Console shows "Elements not found"
**Meaning**: HTML element IDs don't match what code expects

**Check**:
- Does HTML have `id="cameraCheckPreview"`? 
- Does HTML have `id="cameraCheckStatus"`?
- Does HTML have `id="checkCameraBtn"`?

### Problem: getUserMedia error
**Common Errors:**
- `NotAllowedError`: You denied camera permission → Reload and click Allow
- `NotFoundError`: No camera detected → Check if camera is connected
- `NotReadableError`: Camera is being used by another app → Close other apps using camera

### Problem: Video element appears but black screen
**Check Console For:**
- "Video playback started successfully" → If missing, autoplay blocked
- "Stream active: true" → If false, stream not working

**Try**: 
- Click the video element to manually start playback
- Check if browser blocked autoplay (look for icon in address bar)

### Problem: Script errors/not loading
**Check**:
1. Is server running? http://localhost:5000 should load
2. Check Network tab in DevTools - is assessment_fixed.js loading? (Status 200)
3. Check Console for red error messages at page load

---

## Report Back

After testing, report:

1. **Step 1 Result** (simple test page):
   - [ ] Camera works
   - [ ] Camera fails with error: ___________

2. **Step 2 Result** (console on page load):
   - [ ] All expected logs appear
   - [ ] Missing logs / errors: ___________

3. **Step 3 Result** (clicking Check Camera):
   - [ ] Button click detected in console
   - [ ] getUserMedia succeeds
   - [ ] Video appears and plays
   - [ ] Errors: ___________

4. **Step 4 Result** (consent + start button):
   - [ ] Start button enables correctly
   - [ ] Issues: ___________

---

## Quick Commands

**Restart server** (if needed):
```
Ctrl+C (in terminal)
cd backend
npm start
```

**Clear browser cache** (if old code is cached):
- Chrome: Ctrl+Shift+Delete → Clear cache
- Or: Hard reload with Ctrl+F5

**Check if camera is being used:**
- Look for camera indicator light on your device
- Check Task Manager → Camera app shouldn't be running

---

## Next Steps

- If Step 1 fails: Browser/camera hardware issue
- If Step 2 fails: JavaScript loading issue
- If Step 3 fails with no console logs: onclick binding issue  
- If Step 3 fails with errors: Will debug based on exact error message
- If everything works: Move to testing face detection monitoring
