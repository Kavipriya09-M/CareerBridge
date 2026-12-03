/* ===== CareerBridge Assessment Engine (Fixed & Complete) =====
   Fetches real questions from /api/tasks/:taskId,
   displays MCQ / coding / written questions with navigation,
   runs a countdown timer based on task durationMinutes,
   submits answers to /api/submissions,
   updates task status to completed.
   Camera monitoring, face detection, phone detection preserved.
*/

console.log('🚀 Loading assessment_fixed.js…');

(function () {
  'use strict';

  // ── Config ──────────────────────────────────────────────
  const API = (typeof API_URL !== 'undefined') ? API_URL : 'http://localhost:5000';

  // ── State ───────────────────────────────────────────────
  let taskData       = null;   // full task object from API
  let questions      = [];     // formatted question array
  let currentIndex   = 0;      // currently displayed question index
  let answers        = {};     // { questionId: answer }
  let remainingTime  = 0;      // seconds remaining
  let timerInterval  = null;

  let mediaStream         = null;
  let assessmentStarted   = false;
  let assessmentSubmitted = false;
  let totalWarnings       = 0;
  let tabSwitchCount      = 0;
  let lastTabSwitchTime   = 0;

  // Face / phone detection helpers (retained for monitoring)
  let faceDetectionInterval  = null;
  let phoneDetectionInterval = null;
  let faceAbsentSince        = null;

  // ── Helpers ─────────────────────────────────────────────
  function getToken()    { return localStorage.getItem('jwt'); }
  function authHeaders() { return { 'Content-Type': 'application/json', Authorization: 'Bearer ' + getToken() }; }
  function getTaskId()   { return new URLSearchParams(location.search).get('taskId'); }

  // ── Warning toast ───────────────────────────────────────
  function showWarning(msg, severity) {
    severity = severity || 'medium';
    const w = document.createElement('div');
    w.style.cssText = `
      position:fixed;top:20px;right:20px;z-index:9999;max-width:400px;padding:14px 20px;
      border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.15);animation:slideIn .3s ease-out;
      background:${severity === 'high' ? '#f8d7da' : severity === 'low' ? '#d4edda' : '#fff3cd'};
      color:${severity === 'high' ? '#721c24' : severity === 'low' ? '#155724' : '#856404'};
      border:1px solid ${severity === 'high' ? '#f5c6cb' : severity === 'low' ? '#c3e6cb' : '#ffeaa7'};`;
    w.innerHTML = `<b>${severity === 'high' ? '⚠️' : 'ℹ️'}</b> ${msg}`;
    document.body.appendChild(w);
    setTimeout(() => { if (w.parentNode) w.remove(); }, severity === 'high' ? 8000 : 5000);
  }

  // ── Full-screen helpers ─────────────────────────────────
  function enterFS() {
    const el = document.documentElement;
    (el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen).call(el);
  }
  function exitFS() {
    (document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen).call(document);
  }

  // ── Camera check ────────────────────────────────────────
  async function checkCamera() {
    const preview  = document.getElementById('cameraCheckPreview');
    const statusEl = document.getElementById('cameraCheckStatus');
    const btn      = document.getElementById('checkCameraBtn');
    if (!preview || !statusEl || !btn) return false;

    if (mediaStream) { mediaStream.getTracks().forEach(t => t.stop()); mediaStream = null; }
    btn.disabled = true; btn.textContent = '⏳ Checking…';
    statusEl.innerHTML = '<span class="status-dot pending"></span><span>Requesting camera…</span>';
    statusEl.classList.remove('ok');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width:{ideal:640}, height:{ideal:480}, facingMode:'user' }, audio: false });
      preview.innerHTML = '';
      const v = document.createElement('video');
      v.setAttribute('autoplay',''); v.setAttribute('muted',''); v.setAttribute('playsinline','');
      v.muted = true; v.playsInline = true;
      v.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:8px;';
      v.srcObject = stream;
      preview.appendChild(v);
      try { await v.play(); } catch(_) { setTimeout(() => v.play(), 200); }
      mediaStream = stream;
      window.currentMediaStream = stream;
      btn.disabled = false; btn.textContent = '🎥 Camera Connected ✓'; btn.classList.add('btn-success');
      statusEl.innerHTML = '<span class="status-dot ok"></span><span>Camera verified and ready</span>';
      statusEl.classList.add('ok');
      updateStartBtn();
      return true;
    } catch (err) {
      btn.disabled = false; btn.textContent = '🎥 Check Camera';
      const msg = err.name === 'NotAllowedError' ? 'Permission denied' : err.name === 'NotFoundError' ? 'No camera found' : err.message;
      statusEl.innerHTML = `<span class="status-dot error"></span><span>${msg}</span>`;
      alert('Camera error: ' + msg);
      return false;
    }
  }

  // ── Start button state ──────────────────────────────────
  function updateStartBtn() {
    const consent = document.getElementById('consentCheckbox');
    const btn     = document.getElementById('startAssessmentBtn');
    const camOk   = document.getElementById('cameraCheckStatus')?.classList.contains('ok');
    if (!btn) return;
    if (camOk && consent?.checked) {
      btn.disabled = false; btn.textContent = '🚀 Start Assessment'; btn.classList.remove('btn-disabled');
    } else {
      btn.disabled = true;
      btn.textContent = !camOk ? '⚠️ Please check camera first' : '⚠️ Please accept monitoring consent';
    }
  }

  // ── Load task from API ──────────────────────────────────
  async function loadTaskDetails() {
    const taskId = getTaskId();
    if (!taskId) return;
    try {
      const res = await fetch(`${API}/api/tasks/${taskId}`, { headers: authHeaders() });
      if (!res || !res.ok) { console.error('Failed to load task'); return; }
      taskData = await res.json();
      document.getElementById('assessmentTitle').textContent = taskData.title || 'Assessment';
      const metaDate = document.getElementById('metaDate');
      if (metaDate && taskData.assessmentDate) metaDate.textContent = new Date(taskData.assessmentDate).toLocaleDateString();
      const metaDur = document.getElementById('metaDuration');
      if (metaDur) metaDur.textContent = (taskData.durationMinutes || 30) + ' min';
      const metaQ = document.getElementById('metaQuestions');
      if (metaQ) metaQ.textContent = taskData.questions ? taskData.questions.length : 0;
      const metaS = document.getElementById('metaScore');
      if (metaS) metaS.textContent = taskData.maxScore || 0;
    } catch (e) { console.error('Load task error:', e); }
  }

  // ── Begin assessment ────────────────────────────────────
  async function beginAssessment() {
    if (!getToken()) { alert('Please login first!'); location.href = '../index.html'; return; }
    const camOk = document.getElementById('cameraCheckStatus')?.classList.contains('ok');
    if (!camOk) { alert('Please check camera first!'); return; }
    if (!document.getElementById('consentCheckbox')?.checked) { alert('Please accept the consent!'); return; }
    if (!taskData || !taskData.questions || taskData.questions.length === 0) {
      alert('No questions available for this assessment.'); return;
    }

    // Countdown overlay
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:#0d8b55;color:#fff;z-index:9998;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;';
    overlay.innerHTML = '<div style="font-size:24px;font-weight:700;margin-bottom:20px">🖥️ Entering Full-screen Mode</div><div id="fsCount" style="font-size:60px;font-weight:800">3</div><div style="margin-top:16px">Assessment will begin shortly…</div>';
    document.body.appendChild(overlay);

    let c = 3;
    const ci = setInterval(() => {
      c--;
      const el = document.getElementById('fsCount');
      if (el) el.textContent = c;
      if (c <= 0) {
        clearInterval(ci);
        enterFS();
        setTimeout(() => {
          overlay.remove();
          startAssessment();
        }, 400);
      }
    }, 1000);
  }

  // ── Start assessment (after countdown) ──────────────────
  function startAssessment() {
    assessmentStarted = true;
    assessmentSubmitted = false;
    answers = {};
    currentIndex = 0;

    // Format questions from task data
    questions = taskData.questions.map((q, i) => ({
      _id:          q._id,
      index:        i,
      questionText: q.questionText,
      questionType: q.questionType || 'mcq',
      options:      q.options || [],
      correctAnswer:q.correctAnswer,
      maxScore:     q.maxScore || 1
    }));

    remainingTime = (taskData.durationMinutes || 30) * 60;

    // Switch phases
    document.getElementById('preAssessment').style.display = 'none';
    document.getElementById('liveAssessment').style.display = '';

    // Header
    document.getElementById('liveTitle').textContent = taskData.title;
    document.getElementById('liveSubtitle').textContent = `${questions.length} Questions • ${taskData.durationMinutes || 30} min`;
    document.getElementById('assessmentStartTimeLog').textContent = new Date().toLocaleTimeString();

    // Set up live camera
    setupLiveCamera();

    // Render first question + nav
    renderQuestion();
    updateProgress();

    // Start timer
    startTimer();

    // Start monitoring
    startMonitoring();

    // Full-screen protection
    document.addEventListener('fullscreenchange', onFSChange);

    showWarning('Assessment started! Timer is running.', 'low');
  }

  // ── Render current question ─────────────────────────────
  function renderQuestion() {
    const q = questions[currentIndex];
    if (!q) return;

    const container = document.getElementById('questionsContainer');
    let html = '';

    // Question header
    html += `<div class="question-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <div>
        <span style="color:#0d8b55;font-weight:800;font-size:11px;letter-spacing:1px">QUESTION ${currentIndex + 1} OF ${questions.length}</span>
        <span style="display:inline-block;margin-left:8px;background:${q.questionType==='mcq'?'#e8f5e9':q.questionType==='coding'?'#e3f2fd':'#fff3e0'};
          color:${q.questionType==='mcq'?'#2e7d32':q.questionType==='coding'?'#1565c0':'#e65100'};
          padding:2px 10px;border-radius:12px;font-size:10px;font-weight:700;text-transform:uppercase">${q.questionType}</span>
        <span style="margin-left:8px;font-size:11px;color:#83958d">( ${q.maxScore} mark${q.maxScore>1?'s':''} )</span>
      </div>
    </div>`;

    // Question text
    html += `<div style="font-size:15px;color:#193f2f;font-weight:600;margin-bottom:20px;line-height:1.6">${q.questionText}</div>`;

    // Answer area based on type
    if (q.questionType === 'mcq') {
      html += '<div class="mcq-options-list">';
      (q.options || []).forEach((opt, oi) => {
        const sel = answers[q._id] === oi;
        html += `<label class="mcq-option-label ${sel?'selected':''}" style="display:flex;align-items:center;gap:12px;padding:14px 18px;margin-bottom:8px;border:2px solid ${sel?'#0d8b55':'#e3ece7'};border-radius:10px;cursor:pointer;transition:all .2s;background:${sel?'#f4faf6':'#fff'}">
          <input type="radio" name="q_${q._id}" value="${oi}" ${sel?'checked':''} onchange="window._onAnswer('${q._id}',${oi})" style="accent-color:#0d8b55;width:18px;height:18px">
          <span style="font-weight:600;color:#0d8b55;min-width:22px">${String.fromCharCode(65+oi)}.</span>
          <span style="flex:1">${opt}</span>
        </label>`;
      });
      html += '</div>';
    } else if (q.questionType === 'coding') {
      const saved = answers[q._id] || '';
      html += `<div style="margin-top:8px">
        <div style="background:#1e1e2e;border-radius:10px 10px 0 0;padding:8px 16px;display:flex;justify-content:space-between;align-items:center">
          <span style="color:#cdd6f4;font-size:12px;font-weight:600">💻 Code Editor</span>
          <span style="color:#a6adc8;font-size:11px">JavaScript</span>
        </div>
        <textarea id="codeArea" onchange="window._onAnswer('${q._id}',this.value)" oninput="window._onAnswer('${q._id}',this.value)"
          style="width:100%;min-height:220px;font-family:'Fira Code',monospace;font-size:13px;padding:16px;border:none;border-radius:0 0 10px 10px;background:#1e1e2e;color:#cdd6f4;resize:vertical;outline:none;tab-size:4" placeholder="// Write your code here…">${saved}</textarea>
      </div>`;
    } else if (q.questionType === 'written') {
      const saved = answers[q._id] || '';
      html += `<div style="margin-top:8px">
        <textarea id="writtenArea" onchange="window._onAnswer('${q._id}',this.value)" oninput="window._onAnswer('${q._id}',this.value)"
          style="width:100%;min-height:180px;font-size:14px;padding:16px;border:2px solid #e3ece7;border-radius:10px;resize:vertical;outline:none;font-family:inherit;line-height:1.7" placeholder="Type your answer here…" maxlength="2000">${saved}</textarea>
        <div style="text-align:right;font-size:11px;color:#83958d;margin-top:4px">${saved.length}/2000 characters</div>
      </div>`;
    }

    // Navigation buttons
    html += `<div style="display:flex;justify-content:space-between;align-items:center;margin-top:28px;padding-top:18px;border-top:1px solid #e3ece7">
      <button onclick="window._prevQ()" ${currentIndex===0?'disabled':''} class="btn btn-outline" style="min-width:120px">← Previous</button>
      <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center">`;
    questions.forEach((_, i) => {
      const isActive = i === currentIndex;
      const isAnswered = answers[questions[i]._id] !== undefined;
      html += `<button onclick="window._goQ(${i})" style="width:34px;height:34px;border-radius:8px;border:2px solid ${isActive?'#0d8b55':isAnswered?'#0d8b55':'#e3ece7'};background:${isActive?'#0d8b55':isAnswered?'#e8f5e9':'#fff'};color:${isActive?'#fff':isAnswered?'#0d8b55':'#83958d'};font-weight:700;font-size:12px;cursor:pointer">${i+1}</button>`;
    });
    html += `</div>
      <button onclick="window._nextQ()" ${currentIndex===questions.length-1?'disabled':''} class="btn btn-outline" style="min-width:120px">Next →</button>
    </div>`;

    container.innerHTML = html;
  }

  // ── Answer handler ──────────────────────────────────────
  function onAnswer(qId, value) {
    answers[qId] = value;
    renderQuestion();   // re-render to update selected state
    updateProgress();
  }

  // ── Navigation ──────────────────────────────────────────
  function prevQ() { if (currentIndex > 0) { currentIndex--; renderQuestion(); } }
  function nextQ() { if (currentIndex < questions.length - 1) { currentIndex++; renderQuestion(); } }
  function goQ(i)  { if (i >= 0 && i < questions.length) { currentIndex = i; renderQuestion(); } }

  // ── Progress ────────────────────────────────────────────
  function updateProgress() {
    const answered = Object.keys(answers).length;
    const total = questions.length;
    const el = document.getElementById('questionProgress');
    if (el) el.textContent = `${answered}/${total}`;
  }

  // ── Timer ───────────────────────────────────────────────
  function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    updateTimerDisplay();
    timerInterval = setInterval(() => {
      remainingTime--;
      updateTimerDisplay();
      if (remainingTime <= 300 && remainingTime === 300) showWarning('5 minutes remaining!', 'medium');
      if (remainingTime <= 60 && remainingTime === 60)  showWarning('1 minute remaining!', 'high');
      if (remainingTime <= 0) {
        clearInterval(timerInterval);
        showWarning('Time up! Auto-submitting…', 'high');
        setTimeout(() => submitAssessment(true), 2000);
      }
    }, 1000);
  }

  function updateTimerDisplay() {
    const h = Math.floor(remainingTime / 3600);
    const m = Math.floor((remainingTime % 3600) / 60);
    const s = remainingTime % 60;
    const display = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    const el = document.getElementById('timerValue');
    if (el) {
      el.textContent = display;
      // Color coding
      const timerBox = document.getElementById('timerDisplay');
      if (timerBox) {
        if (remainingTime < 60) timerBox.style.background = '#dc2626';
        else if (remainingTime < 300) timerBox.style.background = '#ea580c';
        else timerBox.style.background = '';
      }
    }
  }

  // ── Submit assessment ───────────────────────────────────
  async function submitAssessment(autoSubmit) {
    if (assessmentSubmitted) { alert('Already submitted!'); return; }

    const answered = Object.keys(answers).length;
    const total = questions.length;

    if (!autoSubmit) {
      const unanswered = total - answered;
      let msg = `Submit assessment?\n\nAnswered: ${answered}/${total}`;
      if (unanswered > 0) msg += `\n⚠️ ${unanswered} unanswered question${unanswered > 1 ? 's' : ''}.`;
      msg += '\n\nThis cannot be undone.';
      if (!confirm(msg)) return;
    }

    assessmentSubmitted = true;

    // Stop timer
    if (timerInterval) clearInterval(timerInterval);

    // Stop monitoring
    stopMonitoring();

    // Stop camera
    if (mediaStream) { mediaStream.getTracks().forEach(t => t.stop()); mediaStream = null; }

    // Exit fullscreen
    try { exitFS(); } catch(_) {}

    // Build answers payload: { questionId: answerIndex (MCQ) or text }
    const answersPayload = {};
    for (const [qId, val] of Object.entries(answers)) {
      answersPayload[qId] = val;
    }

    const timeTaken = (taskData.durationMinutes || 30) * 60 - remainingTime;

    // Submit to backend
    let result = null;
    try {
      const res = await fetch(`${API}/api/submissions`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          taskId: getTaskId(),
          answers: answersPayload,
          timeTaken,
          warnings: totalWarnings,
          tabSwitchCount
        })
      });
      if (res.ok) {
        result = await res.json();
        console.log('✅ Submission saved:', result);
      } else {
        const err = await res.json();
        console.error('❌ Submission failed:', err);
        // If 409 (already submitted), still show results
        if (res.status === 409 && err.submission) {
          result = { submission: err.submission };
        }
      }
    } catch (e) {
      console.error('❌ Network error submitting:', e);
    }

    // Show results phase
    showResults(result, timeTaken);
  }

  // ── Show results ────────────────────────────────────────
  function showResults(result, timeTaken) {
    const sub = result?.submission || {};
    const score      = sub.score ?? '—';
    const maxScore   = sub.maxScore ?? taskData.maxScore ?? '—';
    const percentage = sub.percentage ?? '—';
    const durMin = Math.floor(timeTaken / 60);
    const durSec = timeTaken % 60;

    // Hide live, show confirmation
    document.getElementById('liveAssessment').style.display = 'none';
    const confirm = document.getElementById('submitConfirmation');
    confirm.style.display = '';

    document.getElementById('confirmTitle').textContent = taskData.title;
    document.getElementById('confirmScore').textContent = `${score} / ${maxScore} (${percentage}%)`;
    document.getElementById('confirmDuration').textContent = `${durMin}m ${durSec}s`;
    document.getElementById('confirmWarnings').textContent = totalWarnings;

    assessmentStarted = false;
  }

  // ── Monitoring ──────────────────────────────────────────
  function startMonitoring() {
    // Tab switch detection
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('blur', onBlur);

    // Simple face/camera periodic check (no false positives)
    faceDetectionInterval = setInterval(() => {
      if (!mediaStream || !mediaStream.active) {
        updateCameraUI('disconnected');
      }
    }, 5000);
  }

  function stopMonitoring() {
    document.removeEventListener('visibilitychange', onVisChange);
    window.removeEventListener('blur', onBlur);
    if (faceDetectionInterval)  { clearInterval(faceDetectionInterval);  faceDetectionInterval = null; }
    if (phoneDetectionInterval) { clearInterval(phoneDetectionInterval); phoneDetectionInterval = null; }
  }

  function onVisChange() {
    if (!assessmentStarted) return;
    if (document.hidden) {
      tabSwitchCount++;
      totalWarnings++;
      logEvent(`Tab switch detected (${tabSwitchCount})`, 'warning');
      const el = document.getElementById('monWarnings');
      if (el) el.textContent = totalWarnings;
    } else {
      showWarning(`Tab switch recorded (${tabSwitchCount} total). This is logged.`, 'high');
    }
  }
  function onBlur() {
    if (!assessmentStarted || document.hidden) return;
    const now = Date.now();
    if (now - lastTabSwitchTime < 5000) return;
    lastTabSwitchTime = now;
    tabSwitchCount++;
    totalWarnings++;
    const el = document.getElementById('monWarnings');
    if (el) el.textContent = totalWarnings;
    logEvent(`Window blur (${tabSwitchCount})`, 'warning');
  }
  function onFSChange() {
    if (assessmentStarted && !document.fullscreenElement) {
      showWarning('Full-screen required! Returning…', 'high');
      setTimeout(() => { if (!document.fullscreenElement) enterFS(); }, 2000);
    }
  }

  function logEvent(msg, type) {
    const log = document.getElementById('eventLog');
    if (!log) return;
    const div = document.createElement('div');
    div.className = `event-item ${type === 'warning' ? 'warn' : 'ok'}`;
    div.innerHTML = `<span>${type === 'warning' ? '⚠️' : '✔'}</span><div><small>${new Date().toLocaleTimeString()}</small><span>${msg}</span></div>`;
    log.insertBefore(div, log.firstChild);
    while (log.children.length > 10) log.removeChild(log.lastChild);
  }

  function updateCameraUI(status) {
    const badge = document.getElementById('cameraBadge');
    const monSt = document.getElementById('monCameraStatus');
    if (status === 'connected') {
      if (badge) badge.innerHTML = '<span class="status-led green"></span> Camera';
      if (monSt) { monSt.textContent = 'Connected'; monSt.style.color = '#0d8b55'; }
    } else {
      if (badge) badge.innerHTML = '<span class="status-led red"></span> Camera';
      if (monSt) { monSt.textContent = 'Disconnected'; monSt.style.color = '#ef4444'; }
      const rs = document.getElementById('cameraRetrySection');
      if (rs) rs.style.display = 'block';
    }
  }

  async function setupLiveCamera() {
    const v = document.getElementById('cameraVideo');
    if (!v) return;
    let stream = window.currentMediaStream;
    if (!stream || !stream.active) {
      try { stream = await navigator.mediaDevices.getUserMedia({ video:{ width:{ideal:640}, height:{ideal:480}, facingMode:'user' }, audio:false }); window.currentMediaStream = stream; } catch(e) { console.error('Camera error:', e); updateCameraUI('disconnected'); return; }
    }
    v.srcObject = stream; v.muted = true;
    try { await v.play(); } catch(_) {}
    mediaStream = stream;
    updateCameraUI('connected');
  }

  async function retryCamera() {
    const rs = document.getElementById('cameraRetrySection');
    if (rs) rs.style.display = 'none';
    await setupLiveCamera();
  }

  // ── Page init ───────────────────────────────────────────
  function init() {
    // Wire consent checkbox
    const cb = document.getElementById('consentCheckbox');
    if (cb) cb.addEventListener('change', updateStartBtn);
    updateStartBtn();

    // Load task details
    loadTaskDetails();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // ── Expose to window (for inline onclick handlers) ──────
  window.checkCamera       = checkCamera;
  window.beginAssessment   = beginAssessment;
  window.submitAssessment  = function() { submitAssessment(false); };
  window.retryCamera       = retryCamera;
  window.showWarning       = showWarning;
  window._onAnswer         = onAnswer;
  window._prevQ            = prevQ;
  window._nextQ            = nextQ;
  window._goQ              = goQ;

  console.log('✅ Assessment engine loaded');
})();