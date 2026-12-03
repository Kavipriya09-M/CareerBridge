# Camera Functionality Test Guide

## Test Setup
✅ **Backend Server**: Running on http://localhost:5000
✅ **MongoDB**: Connected successfully

## Test URL
Open in browser: **http://localhost:5000/student/student-assessment.html?taskId=TEST123**

---

## Test Checklist

### 1. Initial Page Load
- [ ] Page loads without errors
- [ ] Camera check section is visible
- [ ] "Check Camera" button is present
- [ ] Start Assessment button is disabled (initial state)
- [ ] Consent checkbox is unchecked

### 2. Camera Permission Test
- [ ] Click "Check Camera" button
- [ ] Browser prompts for camera permission
- [ ] Grant camera permission
- [ ] Camera status shows "Initializing..." then "Connected"
- [ ] **CRITICAL**: Live video feed appears (NOT black screen)
- [ ] Video shows actual webcam feed
- [ ] Camera badge shows green status indicator

### 3. Camera Status Updates
- [ ] Initial status: "Not Checked"
- [ ] After clicking: "Initializing..."
- [ ] On success: "Connected" (green)
- [ ] On error: "Permission Denied" or "Disconnected" (red)

### 4. Consent Checkbox Test
- [ ] Check the consent checkbox
- [ ] Start Assessment button becomes enabled (camera must be connected first)
- [ ] Uncheck the checkbox
- [ ] Start Assessment button becomes disabled again

### 5. Start Assessment Button Logic
Test these scenarios:
- [ ] Camera NOT checked + Consent NOT checked = Button DISABLED
- [ ] Camera NOT checked + Consent checked = Button DISABLED
- [ ] Camera checked (connected) + Consent NOT checked = Button DISABLED
- [ ] Camera checked (connected) + Consent checked = Button ENABLED ✅

### 6. Start Assessment Flow
- [ ] Ensure camera is connected and consent is checked
- [ ] Click "Start Assessment" button
- [ ] Page enters fullscreen mode
- [ ] Camera video transfers to live assessment video element
- [ ] Video continues to show live webcam feed
- [ ] Assessment interface displays
- [ ] Timer starts counting down

### 7. Monitoring Systems
Check browser console for these messages:
- [ ] "Starting monitoring systems..."
- [ ] "Monitoring systems started"
- [ ] Face detection interval running (every 2 seconds)
- [ ] Phone detection interval running (every 3 seconds)
- [ ] No duplicate event listener warnings

### 8. Malpractice Detection (Console)
Monitor console for warning messages:
- [ ] Face detection warnings (if face not visible for >3 seconds)
- [ ] Phone detection warnings (simulated at ~5% rate)
- [ ] Tab switch warnings (try switching tabs)
- [ ] Window blur warnings (try clicking outside browser)

### 9. Warning Counter
- [ ] Warning count increases when violations detected
- [ ] Warning badge updates in UI
- [ ] Each malpractice event logged to console

### 10. Camera Stream Management
- [ ] Same camera stream is reused (not requesting permissions multiple times)
- [ ] No "black screen" at any point
- [ ] Video plays smoothly without interruption
- [ ] Camera indicator in browser tab shows camera is active

---

## Common Issues & Solutions

### Black Screen Issues (FIXED)
✅ Added `video.muted = true` for autoplay policy
✅ Added explicit `await video.play()` call
✅ Set proper video attributes (autoplay, playsinline)
✅ Transfer stream to live video element on assessment start

### Button Not Enabling
✅ Check both camera status AND consent checkbox
✅ Must have both conditions true
✅ `updateStartButtonState()` function handles this logic

### Duplicate Listeners (FIXED)
✅ Event listeners removed before adding
✅ Intervals cleared before creating new ones
✅ Cleanup on assessment submission

---

## Expected Console Output

### On Page Load:
```
Initializing assessment page...
Task ID: TEST123
```

### On Camera Check:
```
Checking camera...
Camera check successful
Camera connected successfully
```

### On Start Assessment:
```
Starting new assessment...
Setting up live camera feed...
Live camera feed setup complete
Starting monitoring systems...
Monitoring systems started
```

### During Assessment:
```
[INFO] Face detected
[WARNING] Face not detected
[ERROR] Mobile phone detected
[WARNING] Tab switch detected
```

---

## Testing Notes

**Browser Compatibility:**
- ✅ Chrome/Edge (Recommended)
- ✅ Firefox
- ⚠️ Safari (may have stricter autoplay policies)

**Camera Requirements:**
- Working webcam
- Camera permission granted to browser
- No other apps using camera exclusively

**Fullscreen Notes:**
- Press F11 or Esc to exit fullscreen during testing
- Assessment will detect this as potential malpractice

---

## Test Results

**Date Tested:** _______________  
**Browser:** _______________  
**OS:** Windows  

### Pass/Fail Summary:
- [ ] Camera preview works (no black screen)
- [ ] Camera status updates correctly
- [ ] Start button logic works properly
- [ ] Live video feed transfers successfully
- [ ] Monitoring systems start correctly
- [ ] No duplicate function errors
- [ ] No console errors

### Notes:
_________________________________________________________________
_________________________________________________________________
_________________________________________________________________

---

## Next Steps After Testing

If all tests pass:
1. ✅ Mark task #10 as complete
2. ✅ Document final implementation
3. ✅ Restore CDC routes in server.js if needed
4. ✅ Consider adding real face-api.js integration
5. ✅ Consider adding real coco-ssd phone detection

If issues found:
1. Note specific error messages
2. Check browser console for errors
3. Review network tab for API failures
4. Debug specific failing component
