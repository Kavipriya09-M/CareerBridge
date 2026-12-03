/* PlacementPro - Full-Stack Frontend Script */

// Backend API base URL
const API_URL = "http://localhost:5000";

const studentNav = [
  ["Dashboard", "student.html", "⌂"], ["My Tasks", "student-tasks.html", "📝"],
  ["Placement Events", "student-events.html", "📆"], ["Practice Zone", "student-practice.html", "🧠"],
  ["My Performance", "student-performance.html", "📊"], ["Company Drives", "student-drives.html", "🏢"], ["Notifications", "student-notifications.html", "🔔"],
  ["Profile", "student-profile.html", "👤"]
];

const cdcNav = [
  ["Dashboard", "cdc.html", "⌂"], ["Students", "cdc-students.html", "👨‍🎓"],
  ["Tasks", "cdc-tasks.html", "📋"], ["Assessment Monitoring", "cdc-monitoring.html", "👁️"],
  ["Malpractice Monitoring", "cdc-malpractice.html", "🚨"], ["Placement Events", "cdc-events.html", "📅"], 
  ["Submissions", "cdc-submissions.html", "📥"], ["Performance", "cdc-performance.html", "📊"], 
  ["Reports", "cdc-reports.html", "📈"], ["Notifications", "cdc-notifications.html", "🔔"]
];

let tasks = [];

const events = [
  { date: "25", month: "SEP", title: "Aptitude Assessment", detail: "III Year • CSE", time: "10:00 AM", state: "Active" },
  { date: "28", month: "SEP", title: "Coding Challenge", detail: "III Year • CSE / IT", time: "2:00 PM", state: "Upcoming" },
  { date: "30", month: "SEP", title: "Mock Interview", detail: "IV Year • All Departments", time: "10:00 AM", state: "Upcoming" },
  { date: "03", month: "OCT", title: "Technical Quiz", detail: "II Year • CSE / AIML", time: "11:00 AM", state: "Upcoming" }
];

// --- Auth helpers ---
function getToken() { return localStorage.getItem('jwt'); }
function authHeaders() {
  return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + getToken() };
}

async function authFetch(url, options = {}) {
  const token = getToken();
  if (!token) { window.location.href = '../index.html'; return null; }
  const headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token, ...(options.headers || {}) };
  try {
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem('jwt');
      localStorage.removeItem('placementUser');
      window.location.href = '../index.html';
      return null;
    }
    return res;
  } catch (err) {
    console.error('API fetch error:', err);
    return null;
  }
}

// --- Navigation ---
function navHTML(role) {
  const items = role === "cdc" ? cdcNav : studentNav;
  const path = location.pathname.split("/").pop() || "index.html";
  let html = `<div class="side-brand"><span class="brand-mark">P</span><div><b>PlacementPro</b><small>${role === "cdc" ? "CDC Portal" : "Student Portal"}</small></div></div>`;
  html += `<div class="side-menu"><span class="menu-label">MAIN MENU</span>`;
  items.forEach((item) => {
    const active = path === item[1] ? "active" : "";
    html += `<a class="side-link ${active}" href="${item[1]}"><span>${item[2]}</span>${item[0]}</a>`;
  });
  if (role === "student") html += `<span class="menu-label extra">ACCOUNT</span>`;
  else html += `<span class="menu-label extra">MANAGEMENT</span>`;
  html += `</div><button class="logout-button" onclick="logout()">↪ Logout</button>`;
  return html;
}

function initSidebar() {
  const side = document.getElementById("sidebar");
  if (side) side.innerHTML = navHTML(document.body.dataset.role || "student");
}

// --- Modal System ---
function showModal(title, contentHtml) {
  // Remove any existing generic modal
  let existing = document.getElementById('genericModal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'genericModal';
  modal.className = 'modal show';
  modal.innerHTML = `
    <div class="modal-card" style="width:600px;max-height:85vh;overflow-y:auto;">
      <button class="close" onclick="closeModal()">×</button>
      <h2 style="font-size:18px;margin-bottom:15px;">${title}</h2>
      <div>${contentHtml}</div>
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
}

function closeModal() {
  const modal = document.getElementById('genericModal');
  if (modal) modal.remove();
}

// --- Login ---
function openRoleModal() { const m = document.getElementById("roleModal"); if (m) m.classList.add("show"); }
function openLogin(role) {
  closeModals();
  const m = document.getElementById("loginModal");
  if (!m) return;
  m.dataset.role = role;
  document.getElementById("loginTitle").textContent = role === "cdc" ? "CDC Login" : "Student Login";
  document.getElementById("loginIcon").textContent = role === "cdc" ? "C" : "P";
  document.getElementById("demoText").textContent = role === "cdc" ? "cdc@placementpro.com / cdc123" : "student@placementpro.com / student123";
  m.classList.add("show");
}
function closeModals() { document.querySelectorAll(".modal").forEach(m => m.classList.remove("show")); }

async function handleLogin(e) {
  e.preventDefault();
  const m = document.getElementById("loginModal");
  const role = m.dataset.role;
  const email = document.getElementById("loginEmail").value.trim();
  const pass = document.getElementById("loginPassword").value.trim();
  try {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: pass, role })
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.message || 'Login failed');
      return;
    }
    
    // Store authentication data
    localStorage.setItem('jwt', data.token);
    localStorage.setItem('token', data.token); // Also store as 'token' for consistency
    localStorage.setItem('placementUser', JSON.stringify(data.user));
    localStorage.setItem('user', JSON.stringify(data.user)); // Also store as 'user'
    
    console.log('✅ Login successful:', data.user.name);
    
    // Mark attendance for student login
    if (role === 'student') {
      try {
        console.log('📝 Marking student attendance...');
        
        const attendanceRes = await fetch(`${API_URL}/api/attendance/mark-login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${data.token}`
          },
          body: JSON.stringify({
            studentId: data.user._id || data.user.id,
            studentName: data.user.name,
            registerNumber: data.user.registerNumber || data.user.studentId,
            department: data.user.department,
            loginTime: new Date().toISOString()
          })
        });
        
        if (attendanceRes.ok) {
          const attendanceData = await attendanceRes.json();
          console.log('✅ Attendance marked:', attendanceData);
          
          // Store attendance session ID for logout tracking
          if (attendanceData.data && attendanceData.data._id) {
            localStorage.setItem('currentAttendanceId', attendanceData.data._id);
            localStorage.setItem('sessionStartTime', new Date().toISOString());
          }
        } else {
          console.warn('⚠️ Failed to mark attendance (non-blocking)');
        }
      } catch (attendanceError) {
        console.error('❌ Attendance marking error (non-blocking):', attendanceError);
        // Don't block login if attendance fails
      }
    }
    
    // Redirect to appropriate dashboard
    window.location.href = role === 'cdc' ? 'cdc/cdc.html' : 'student/student.html';
  } catch (err) {
    console.error(err);
    alert('Network error during login. Make sure the backend server is running on port 5000.');
  }
}

// Working hours tracking with heartbeat
let workingHoursInterval = null;
const HEARTBEAT_INTERVAL = 60000; // 1 minute

function startWorkingHoursTracking() {
  const attendanceId = localStorage.getItem('currentAttendanceId');
  const token = localStorage.getItem('jwt') || localStorage.getItem('token');
  
  if (!attendanceId || !token) {
    console.log('⚠️ No attendance session found, skipping working hours tracking');
    return;
  }
  
  console.log('⏱️ Starting working hours tracking...');
  
  // Clear any existing interval
  if (workingHoursInterval) {
    clearInterval(workingHoursInterval);
  }
  
  // Send heartbeat immediately
  sendHeartbeat(attendanceId, token);
  
  // Then send every minute
  workingHoursInterval = setInterval(() => {
    sendHeartbeat(attendanceId, token);
  }, HEARTBEAT_INTERVAL);
  
  // Also send on page visibility change (when returning to tab)
  document.addEventListener('visibilitychange', function() {
    if (!document.hidden && attendanceId && token) {
      sendHeartbeat(attendanceId, token);
    }
  });
  
  // Send heartbeat before page unload
  window.addEventListener('beforeunload', function() {
    if (attendanceId && token) {
      // Use sendBeacon for reliability on page unload
      const data = JSON.stringify({
        attendanceId: attendanceId,
        activeTime: Date.now()
      });
      
      const blob = new Blob([data], { type: 'application/json' });
      navigator.sendBeacon(`${API_URL}/api/attendance/heartbeat`, blob);
    }
  });
}

async function sendHeartbeat(attendanceId, token) {
  try {
    const response = await fetch(`${API_URL}/api/attendance/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        attendanceId: attendanceId,
        activeTime: Date.now()
      })
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log(`💓 Heartbeat sent - Working hours: ${data.workingHours}h`);
      
      // Update UI if element exists
      const workingHoursEl = document.getElementById('workingHoursDisplay');
      if (workingHoursEl && data.workingHours !== undefined) {
        workingHoursEl.textContent = `${data.workingHours}h`;
      }
    }
  } catch (error) {
    console.error('❌ Heartbeat error:', error);
  }
}

function stopWorkingHoursTracking() {
  if (workingHoursInterval) {
    clearInterval(workingHoursInterval);
    workingHoursInterval = null;
    console.log('⏱️ Working hours tracking stopped');
  }
}

function logout() {
  // Stop working hours tracking
  stopWorkingHoursTracking();
  
  // Mark logout time before logging out
  const attendanceId = localStorage.getItem('currentAttendanceId');
  const token = localStorage.getItem('jwt') || localStorage.getItem('token');
  
  if (attendanceId && token) {
    // Send logout request (don't wait for response)
    fetch(`${API_URL}/api/attendance/mark-logout/${attendanceId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        logoutTime: new Date().toISOString()
      })
    }).then(() => {
      console.log('✅ Logout time marked');
    }).catch(err => {
      console.error('❌ Failed to mark logout time:', err);
    });
  }
  
  // Clean up local storage
  localStorage.removeItem("placementUser");
  localStorage.removeItem("user");
  localStorage.removeItem("jwt");
  localStorage.removeItem("token");
  localStorage.removeItem("currentAttendanceId");
  localStorage.removeItem("sessionStartTime");
  
  // Stop camera if active
  if (window.currentMediaStream) {
    window.currentMediaStream.getTracks().forEach(t => t.stop());
  }
  
  // Redirect to home
  window.location.href = "../index.html";
}

// --- Task Rendering ---
function taskCard(t) {
  const label = t.status === "completed" ? "Completed" : t.status === "pending" ? "Pending" : "Upcoming";
  const taskId = t._id || '';
  let actionBtn = '';
  if (t.status === "completed") {
    actionBtn = `<button class="small-btn" onclick="viewTaskResult('${taskId}')">✓ Done</button>`;
  } else if (t.status === "pending" && t.questions && t.questions.length > 0) {
    actionBtn = `<button class="small-btn start-task-btn" onclick="navigateToAssessment('${taskId}')">▶ Start Task</button>`;
  } else if (t.status === "pending") {
    actionBtn = `<button class="small-btn" onclick="navigateToAssessment('${taskId}')">▶ Start Task</button>`;
  } else {
    actionBtn = `<button class="small-btn" onclick="viewTaskDetails('${taskId}')">View Task</button>`;
  }

  const deadline = t.deadline || (t.assessmentDate ? new Date(t.assessmentDate).toLocaleDateString() : '--');
  const duration = t.duration || (t.durationMinutes ? t.durationMinutes + ' Minutes' : '--');
  const monitoringBadge = t.monitoringRequired ? ' <span class="pill" style="background:#fff8e6;color:#c58613;font-size:7px;">👁️ Monitored</span>' : '';

  return `<article class="task-row"><span class="large-task-icon">${t.icon || '📝'}</span><div class="task-content"><h3>${t.title}${monitoringBadge}</h3><p>${t.type || ''}</p><small>⏱ ${duration} &nbsp; • &nbsp; 📅 ${deadline}</small></div><div class="task-side"><mark class="pill ${t.status}">${label}</mark>${actionBtn}</div></article>`;
}

function navigateToAssessment(taskId) {
  if (!taskId) { alert('No task ID available.'); return; }
  window.location.href = 'student-assessment.html?taskId=' + taskId;
}

function viewTaskDetails(taskId) {
  if (!taskId) return;
  authFetch(`${API_URL}/api/tasks/${taskId}`).then(async (res) => {
    if (!res) return;
    const task = await res.json();
    const date = task.assessmentDate ? new Date(task.assessmentDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : task.deadline || '--';
    const time = task.assessmentStartTime ? `${task.assessmentStartTime} - ${task.assessmentEndTime || ''}` : '--';
    showModal(task.title, `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
        <div class="meta-item"><span>📅</span><div><small>Date</small><b>${date}</b></div></div>
        <div class="meta-item"><span>⏰</span><div><small>Time</small><b>${time}</b></div></div>
        <div class="meta-item"><span>⏱</span><div><small>Duration</small><b>${task.durationMinutes || 30} min</b></div></div>
        <div class="meta-item"><span>📝</span><div><small>Questions</small><b>${task.questions ? task.questions.length : 0}</b></div></div>
      </div>
      ${task.description ? `<p style="font-size:12px;color:#647c70;margin-bottom:14px;">${task.description}</p>` : ''}
      ${task.monitoringRequired ? '<p style="font-size:11px;color:#c58613;background:#fff8e6;padding:10px;border-radius:8px;">👁️ This assessment requires camera monitoring.</p>' : ''}
    `);
  });
}

function viewTaskResult(taskId) {
  if (!taskId) return;
  authFetch(`${API_URL}/api/submissions/student`).then(async (res) => {
    if (!res) return;
    const submissions = await res.json();
    const sub = submissions.find(s => s.task && (s.task._id === taskId || s.task === taskId));
    if (sub) {
      showModal('Submission Result', `
        <div style="text-align:center;padding:20px;">
          <div style="width:60px;height:60px;margin:0 auto 14px;border-radius:50%;background:#0d8b55;color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;">✓</div>
          <h3 style="margin-bottom:8px;">${sub.task ? sub.task.title : 'Assessment'}</h3>
          <div style="background:#f4faf6;border-radius:10px;padding:16px;margin-top:12px;">
            <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #e3ece7;font-size:12px;"><span style="color:#83958d;">Score</span><b>${sub.score !== undefined ? sub.score : '--'}/${sub.maxScore || '--'}</b></div>
            <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #e3ece7;font-size:12px;"><span style="color:#83958d;">Percentage</span><b>${sub.percentage !== undefined ? sub.percentage + '%' : '--'}</b></div>
            <div style="display:flex;justify-content:space-between;padding:6px 0;font-size:12px;"><span style="color:#83958d;">Status</span><b style="color:#0d8b55;">${sub.status || 'submitted'}</b></div>
            ${sub.feedback ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid #e3ece7;"><small style="color:#83958d;">Feedback</small><p style="font-size:12px;margin-top:4px;">${sub.feedback}</p></div>` : ''}
          </div>
        </div>
      `);
    } else {
      showModal('Result', '<p style="text-align:center;color:#83958d;padding:30px;">No submission found for this task.</p>');
    }
  });
}

function eventCard(e) {
  return `<article class="event-card-full"><div class="date-box"><b>${e.date}</b><small>${e.month}</small></div><div class="event-info"><h3>${e.title}</h3><p>${e.detail}</p><small>📅 ${e.time}</small></div><mark class="pill ${e.state === "Active" ? "done" : "neutral"}">${e.state}</mark></article>`;
}

// --- Data Fetching & Rendering ---
async function fetchTasks() {
  const token = getToken();
  if (!token) return; // Not logged in (landing page)
  try {
    const res = await authFetch(`${API_URL}/api/tasks`);
    if (!res) return;
    const data = await res.json();
    tasks = data.map(t => ({
      ...t,
      icon: t.icon || '📝',
      duration: t.duration || (t.durationMinutes ? t.durationMinutes + ' Minutes' : '30 Minutes'),
      deadline: t.deadline || (t.assessmentDate ? new Date(t.assessmentDate).toLocaleDateString() : '--')
    }));
  } catch (err) {
    console.error('Failed to fetch tasks:', err);
  }
}

async function renderData() {
  // Fetch tasks from backend if logged in
  await fetchTasks();

  const dashTasks = document.getElementById("dashboardTasks");
  if (dashTasks) {
    if (tasks.length === 0) {
      dashTasks.innerHTML = '<p style="text-align:center;color:#83958d;padding:20px;font-size:12px;">No tasks assigned yet.</p>';
    } else {
      dashTasks.innerHTML = tasks.slice(0, 3).map(taskCard).join("");
    }
  }

  const allTasks = document.getElementById("allTasks");
  if (allTasks) {
    if (tasks.length === 0) {
      allTasks.innerHTML = '<p style="text-align:center;color:#83958d;padding:30px;font-size:12px;">No tasks assigned yet. Tasks will appear here when CDC assigns them.</p>';
    } else {
      allTasks.innerHTML = tasks.map(taskCard).join("");
    }
  }

  const dashEvents = document.getElementById("dashboardEvents");
  if (dashEvents) dashEvents.innerHTML = events.slice(0, 3).map(eventCard).join("");
  const allEvents = document.getElementById("allEvents");
  if (allEvents) allEvents.innerHTML = events.map(eventCard).join("");
  const cdcEvents = document.getElementById("cdcUpcomingEvents");
  if (cdcEvents) cdcEvents.innerHTML = events.slice(0, 3).map(eventCard).join("");
  const cdcAllEvents = document.getElementById("cdcAllEvents");
  if (cdcAllEvents) cdcAllEvents.innerHTML = events.map(eventCard).join("");

  // CDC tasks page - show tasks from backend
  const cdcTasks = document.getElementById("cdcTasks");
  if (cdcTasks) {
    if (tasks.length === 0) {
      cdcTasks.innerHTML = '<p style="text-align:center;color:#83958d;padding:30px;font-size:12px;">No tasks created yet. Use the Create Task form to add tasks.</p>';
    } else {
      cdcTasks.innerHTML = tasks.map(t => cdcTaskCard(t)).join("");
    }
  }

  // Update student dashboard stats dynamically
  updateStudentStats();
  // Update CDC dashboard stats dynamically
  updateCdcStats();
}

function cdcTaskCard(t) {
  const assignedCount = t.assignedTo ? t.assignedTo.length : 0;
  const targetInfo = [t.targetYear, t.targetDepartment, t.targetSection].filter(v => v && v !== 'All Years' && v !== 'All Departments' && v !== 'All Sections').join(' • ') || 'All Students';
  const deadline = t.deadline || (t.assessmentDate ? new Date(t.assessmentDate).toLocaleDateString() : '--');
  return `<article class="task-row"><span class="large-task-icon">${t.icon || '📝'}</span><div class="task-content"><h3>${t.title}</h3><p>${t.type || ''} • ${targetInfo}</p><small>⏱ ${t.duration || t.durationMinutes + ' min'} &nbsp; • &nbsp; 📅 ${deadline} &nbsp; • &nbsp; 👥 ${assignedCount} students</small></div><div class="task-side"><mark class="pill ${t.status}">${t.status}</mark><button class="small-btn" onclick="deleteCdcTask('${t._id}')">🗑 Delete</button></div></article>`;
}

async function deleteCdcTask(taskId) {
  if (!confirm('Are you sure you want to delete this task?')) return;
  try {
    const res = await authFetch(`${API_URL}/api/tasks/${taskId}`, { method: 'DELETE' });
    if (res && res.ok) {
      alert('Task deleted successfully.');
      renderData();
    } else {
      alert('Failed to delete task.');
    }
  } catch (e) {
    alert('Error deleting task.');
  }
}

async function updateStudentStats() {
  const statCards = document.querySelectorAll('.stat-grid .stat-card b');
  if (statCards.length < 4 || document.body.dataset.role !== 'student') return;

  const assigned = tasks.length;
  const completed = tasks.filter(t => t.status === 'completed').length;
  const pending = tasks.filter(t => t.status === 'pending').length;
  const readiness = assigned > 0 ? Math.round((completed / assigned) * 100) : 0;

  statCards[0].textContent = assigned;
  statCards[1].textContent = completed;
  statCards[2].textContent = pending;
  statCards[3].textContent = readiness + '%';

  // Update circle progress if present
  const circle = document.querySelector('.circle-progress strong');
  if (circle) circle.textContent = readiness + '%';
  const circleSmall = document.querySelector('.circle-progress');
  if (circleSmall) circleSmall.style.background = `conic-gradient(#0d9b5c ${readiness}%, #e1ece5 0)`;
}

async function updateCdcStats() {
  if (document.body.dataset.role !== 'cdc') return;
  const statCards = document.querySelectorAll('.stat-grid .stat-card b');
  if (statCards.length < 4) return;

  try {
    // Get student count
    const usersRes = await authFetch(`${API_URL}/api/auth/me`);
    // Get real task count
    const taskCount = tasks.length;
    // Get submissions count
    let submissionCount = 0;
    try {
      const subRes = await authFetch(`${API_URL}/api/submissions/cdc/all`);
      if (subRes) {
        const subs = await subRes.json();
        submissionCount = subs.filter(s => s.status === 'submitted').length;
      }
    } catch (e) { /* ignore */ }

    statCards[1].textContent = taskCount;
    statCards[2].textContent = submissionCount;
  } catch (e) {
    console.error('CDC stats error:', e);
  }
}

function filterTasks(type, btn) {
  document.querySelectorAll(".filter").forEach(x => x.classList.remove("active"));
  if (btn) btn.classList.add("active");
  const data = type === "all" ? tasks : tasks.filter(t => t.status === type);
  const box = document.getElementById("allTasks");
  if (box) {
    if (data.length === 0) {
      box.innerHTML = `<p style="text-align:center;color:#83958d;padding:30px;font-size:12px;">No ${type === 'all' ? '' : type + ' '}tasks found.</p>`;
    } else {
      box.innerHTML = data.map(taskCard).join("");
    }
  }
}

// --- Create Task (CDC) ---
async function createTask(e) {
  e.preventDefault();
  const f = e.target;
  const title = f.title.value;
  const type = f.type.value;
  const yearRaw = f.year.value;
  const department = f.department.value;
  const section = f.section.value;
  const deadline = f.deadline.value;
  const durationRaw = f.duration.value;

  // Parse year value
  const targetYear = yearRaw.replace(' Year', '');

  // Parse duration to minutes
  const durationMatch = durationRaw.match(/(\d+)/);
  const durationMinutes = durationMatch ? parseInt(durationMatch[1]) : 30;

  // Determine assessment date/time
  const assessmentDate = deadline;
  const assessmentStartTime = '10:00';
  const assessmentEndTime = calculateEndTime('10:00', durationMinutes);

  // Build questions from question manager (if any)
  const questions = collectQuestions();

  const payload = {
    title, type, duration: durationRaw, durationMinutes,
    deadline, status: 'pending',
    description: `${type} assigned to ${yearRaw} - ${department}`,
    targetYear, targetDepartment: department, targetSection: section,
    assessmentDate, assessmentStartTime, assessmentEndTime,
    monitoringRequired: true,
    questions
  };

  try {
    const res = await authFetch(`${API_URL}/api/tasks`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (!res) return;
    const data = await res.json();
    if (res.ok) {
      const assignedCount = data.assignedTo ? data.assignedTo.length : 0;
      alert(`Task assigned successfully!\n\n${title}\nTarget: ${yearRaw} • ${department}\nAssigned to: ${assignedCount} student(s)\nQuestions: ${questions.length}`);
      f.reset();
      // Clear question manager
      const qc = document.getElementById('questionsList');
      if (qc) qc.innerHTML = '';
      renderData();
    } else {
      alert(data.message || 'Failed to create task.');
    }
  } catch (err) {
    console.error('Create task error:', err);
    alert('Failed to create task. Please check your connection.');
  }
}

function calculateEndTime(startTime, durationMinutes) {
  const [h, m] = startTime.split(':').map(Number);
  const totalMin = h * 60 + m + durationMinutes;
  const endH = Math.floor(totalMin / 60) % 24;
  const endM = totalMin % 60;
  return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
}

// --- Question Management UI ---
let questionCounter = 0;
function collectQuestions() {
  const questions = [];
  document.querySelectorAll('.question-entry').forEach(entry => {
    const qType = entry.querySelector('.q-type-select')?.value || 'mcq';
    const qText = entry.querySelector('.q-text-input')?.value || '';
    if (!qText.trim()) return;

    const q = { questionText: qText, questionType: qType, maxScore: parseInt(entry.querySelector('.q-score-input')?.value || '1') };

    if (qType === 'mcq') {
      q.options = [];
      entry.querySelectorAll('.q-option-input').forEach(opt => {
        if (opt.value.trim()) q.options.push(opt.value.trim());
      });
      q.correctAnswer = entry.querySelector('.q-correct-input')?.value || '';
    }
    questions.push(q);
  });
  return questions;
}

function addQuestion() {
  questionCounter++;
  const container = document.getElementById('questionsList');
  if (!container) return;

  const div = document.createElement('div');
  div.className = 'question-entry';
  div.id = `qentry-${questionCounter}`;
  div.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <b style="font-size:12px;">Question ${questionCounter}</b>
      <button type="button" class="small-btn" onclick="this.closest('.question-entry').remove()" style="margin:0;color:#ef4444;">✕ Remove</button>
    </div>
    <div class="form-row" style="margin-bottom:8px;">
      <div>
        <label>Type</label>
        <select class="q-type-select" onchange="toggleQuestionOptions(this)">
          <option value="mcq">MCQ</option>
          <option value="coding">Coding</option>
          <option value="written">Written Answer</option>
        </select>
      </div>
      <div>
        <label>Max Score</label>
        <input class="q-score-input" type="number" value="2" min="1" max="100" style="width:100%;">
      </div>
    </div>
    <label>Question Text</label>
    <input class="q-text-input" placeholder="Enter question..." required style="margin-bottom:8px;">
    <div class="mcq-options-section">
      <label>Options (MCQ)</label>
      <input class="q-option-input" placeholder="Option A" style="margin-bottom:4px;">
      <input class="q-option-input" placeholder="Option B" style="margin-bottom:4px;">
      <input class="q-option-input" placeholder="Option C" style="margin-bottom:4px;">
      <input class="q-option-input" placeholder="Option D" style="margin-bottom:8px;">
      <label>Correct Answer</label>
      <input class="q-correct-input" placeholder="Enter the correct option text exactly">
    </div>
    <hr style="border:none;border-top:1px solid #e3ece7;margin:12px 0;">
  `;
  container.appendChild(div);
}

function toggleQuestionOptions(select) {
  const entry = select.closest('.question-entry');
  const mcqSection = entry.querySelector('.mcq-options-section');
  if (select.value === 'mcq') {
    mcqSection.style.display = 'block';
  } else {
    mcqSection.style.display = 'none';
  }
}

// --- Placeholder stubs (used by timetable page) ---
function startAssessmentTimer(seconds) {
  console.log('Assessment timer start requested:', seconds, 'seconds');
}

function initializeMalpracticeMonitoring(sessionId, stream) {
  console.log('Monitoring initialization requested for session:', sessionId);
}

function loadAssessmentQuestions(sessionId) {
  console.log('Question loading requested for session:', sessionId);
}

// --- Practice Zone Navigation ---
function demoAction(name) {
  // Remove feature preview popups and navigate to actual functional pages
  if (name === 'Aptitude Practice' || name === 'Coding Practice' || name === 'Technical Quiz' || name === 'Interview Practice') {
    // Store the selected practice type for the assessment interface
    sessionStorage.setItem('practiceType', name);
    
    // Navigate to the actual assessment interface
    if (window.location.pathname.includes('student-practice.html')) {
      // If already on practice page, show the assessment interface
      loadAssessmentInterface(name);
    } else {
      // Navigate to practice page which will handle assessment loading
      window.location.href = 'student-practice.html';
    }
  } else {
    // For other features, navigate to appropriate page
    if (name.includes('Tasks')) window.location.href = 'student-tasks.html';
    else if (name.includes('Events')) window.location.href = 'student-events.html';
    else if (name.includes('Performance')) window.location.href = 'student-performance.html';
    else if (name.includes('Drives')) window.location.href = 'student-drives.html';
    else if (name.includes('Notifications')) window.location.href = 'student-notifications.html';
    else if (name.includes('Profile')) window.location.href = 'student-profile.html';
  }
}

// Function to load assessment interface (to be implemented in student-practice.html)
function loadAssessmentInterface(practiceType) {
  // This function will be implemented in the student-practice.html file
  // to load the actual functional assessment interface
  console.log(`Loading assessment interface for: ${practiceType}`);
}

// --- Init ---
document.addEventListener("DOMContentLoaded", async () => {
  initSidebar();
  await renderData();

  // Inject question manager into CDC task form if on CDC dashboard
  injectQuestionManager();

  document.querySelectorAll(".modal").forEach(m => m.addEventListener("click", e => { if (e.target === m) closeModals() }));
  
  // Start working hours tracking for students
  if (document.body.dataset.role === 'student') {
    const attendanceId = localStorage.getItem('currentAttendanceId');
    if (attendanceId) {
      console.log('📊 Initializing working hours tracking...');
      startWorkingHoursTracking();
    }
    
    // Load student attendance info
    loadStudentAttendance();
  }
});

// Load student attendance data
async function loadStudentAttendance() {
  try {
    const token = localStorage.getItem('jwt') || localStorage.getItem('token');
    if (!token) return;
    
    const response = await fetch(`${API_URL}/api/attendance`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      updateStudentAttendanceUI(data);
    }
  } catch (error) {
    console.error('Error loading student attendance:', error);
  }
}

// Update student attendance UI
function updateStudentAttendanceUI(attendanceData) {
  const container = document.getElementById('attendanceInfo');
  if (!container) return;
  
  // Find today's attendance
  const today = new Date().toISOString().split('T')[0];
  let todayAttendance = null;
  
  if (Array.isArray(attendanceData)) {
    todayAttendance = attendanceData.find(record => {
      const recordDate = new Date(record.createdAt).toISOString().split('T')[0];
      return recordDate === today;
    });
  }
  
  if (todayAttendance) {
    const loginTime = todayAttendance.startTime ? new Date(todayAttendance.startTime).toLocaleTimeString() : '--';
    const workingHours = todayAttendance.startTime ? calculateWorkingHours(todayAttendance.startTime, todayAttendance.endTime) : 0;
    
    container.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; padding: 20px;">
        <div style="text-align: left;">
          <div style="display: flex; align-items: center; margin-bottom: 10px;">
            <span style="background: #d4f4dd; color: #0d8b55; padding: 4px 10px; border-radius: 12px; font-size: 12px; font-weight: 600;">Present</span>
            <span style="margin-left: 10px; color: #0d8b55; font-size: 12px;">✅ Marked at login</span>
          </div>
          <div style="font-size: 12px; color: #647c70; margin-bottom: 5px;">Login Time: ${loginTime}</div>
          <div style="font-size: 12px; color: #647c70;">Working Hours: <strong style="color: #193f2f; font-size: 14px;">${workingHours}h</strong></div>
        </div>
        <div style="text-align: center;">
          <div style="font-size: 28px; color: #0d8b55;">📊</div>
          <div style="font-size: 10px; color: #647c70;">Today</div>
        </div>
      </div>
      <div style="background: #f0f7f3; padding: 10px; border-radius: 6px; font-size: 11px; color: #647c70; margin-top: 10px;">
        Your attendance is automatically tracked when you login. Working hours are calculated based on session activity.
      </div>
    `;
  } else {
    container.innerHTML = `
      <div style="padding: 30px 20px;">
        <div style="font-size: 48px; color: #647c70; margin-bottom: 10px;">📊</div>
        <h3 style="margin: 0 0 10px 0;">No Attendance Recorded Today</h3>
        <p style="color: #647c70; margin: 0;">Login time and working hours will be tracked automatically when you start working.</p>
        <div style="background: #f0f7f3; padding: 10px; border-radius: 6px; font-size: 11px; color: #647c70; margin-top: 20px;">
          Your attendance is marked as <strong>Present</strong> automatically when you login.
        </div>
      </div>
    `;
  }
}

// Helper function to calculate working hours
function calculateWorkingHours(startTime, endTime) {
  if (!startTime) return 0;
  
  const start = new Date(startTime);
  const end = endTime ? new Date(endTime) : new Date();
  
  const diffMs = end - start;
  const diffHours = diffMs / (1000 * 60 * 60);
  
  return Math.max(0, Math.round(diffHours * 10) / 10); // Round to 1 decimal
}

function injectQuestionManager() {
  const taskForm = document.getElementById('taskForm');
  if (!taskForm || document.body.dataset.role !== 'cdc') return;

  // Check if already injected
  if (document.getElementById('questionManager')) return;

  const submitBtn = taskForm.querySelector('button[type="submit"]');
  const managerHtml = `
    <div id="questionManager" style="margin-top:16px;border-top:1px solid #e3ece7;padding-top:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div><span style="font-size:9px;color:#0d8b55;font-weight:800;letter-spacing:1.2px;">QUESTIONS</span><h3 style="font-size:15px;color:#193f2f;margin-top:3px;">Question Management</h3></div>
        <button type="button" class="btn btn-outline" style="padding:8px 14px;font-size:11px;" onclick="addQuestion()">+ Add Question</button>
      </div>
      <div id="questionsList"></div>
    </div>
  `;
  submitBtn.insertAdjacentHTML('beforebegin', managerHtml);
}

// ========================
// Timetable data for CareerBridge Placement System
// ========================
const timetableSessions = [
  {
    id: "SESS001",
    title: "Aptitude Assessment - Round 1",
    sessionType: "assessment",
    academicYear: "III",
    department: "CSE",
    batch: "A",
    date: "2026-10-15",
    startTime: "10:00",
    endTime: "11:30",
    durationMinutes: 90,
    venue: "Lab 301",
    mode: "offline",
    status: "published",
    monitoringRequired: true,
    description: "Quantitative aptitude test covering arithmetic, algebra, and logical reasoning.",
    maxParticipants: 60,
    enrolledCount: 45
  },
  {
    id: "SESS002",
    title: "Coding Challenge - Arrays & Strings",
    sessionType: "coding_test",
    academicYear: "III",
    department: "CSE",
    batch: "A",
    date: "2026-10-18",
    startTime: "14:00",
    endTime: "16:00",
    durationMinutes: 120,
    venue: "Online",
    mode: "online",
    meetingLink: "https://meet.google.com/abc-xyz-123",
    status: "published",
    monitoringRequired: true,
    description: "Programming assessment focusing on array manipulation and string algorithms.",
    maxParticipants: 60,
    enrolledCount: 52
  },
  {
    id: "SESS003",
    title: "Mock Interview Preparation",
    sessionType: "interview_preparation",
    academicYear: "IV",
    department: "CSE",
    batch: "B",
    date: "2026-10-20",
    startTime: "09:30",
    endTime: "12:30",
    durationMinutes: 180,
    venue: "CDC Hall",
    mode: "offline",
    status: "published",
    monitoringRequired: false,
    description: "Practice interviews with industry experts covering technical and HR questions.",
    maxParticipants: 40,
    enrolledCount: 38
  },
  {
    id: "SESS004",
    title: "Technical Quiz - DBMS & OS",
    sessionType: "assessment",
    academicYear: "II",
    department: "CSE",
    batch: "A",
    date: "2026-10-22",
    startTime: "11:00",
    endTime: "12:00",
    durationMinutes: 60,
    venue: "Lab 205",
    mode: "offline",
    status: "published",
    monitoringRequired: true,
    description: "Database management systems and operating systems fundamentals quiz.",
    maxParticipants: 70,
    enrolledCount: 62
  },
  {
    id: "SESS005",
    title: "Placement Training - Resume Workshop",
    sessionType: "placement_training",
    academicYear: "III",
    department: "CSE",
    batch: "B",
    date: "2026-10-25",
    startTime: "15:00",
    endTime: "17:00",
    durationMinutes: 120,
    venue: "Seminar Hall",
    mode: "offline",
    status: "published",
    monitoringRequired: false,
    description: "Learn how to create effective resumes and cover letters for placement.",
    maxParticipants: 100,
    enrolledCount: 85
  },
  {
    id: "SESS006",
    title: "Aptitude Assessment - Round 2",
    sessionType: "assessment",
    academicYear: "IV",
    department: "CSE",
    batch: "A",
    date: "2026-10-28",
    startTime: "10:00",
    endTime: "12:00",
    durationMinutes: 120,
    venue: "Online",
    mode: "online",
    meetingLink: "https://meet.google.com/def-uvw-456",
    status: "published",
    monitoringRequired: true,
    description: "Advanced quantitative aptitude and data interpretation assessment.",
    maxParticipants: 80,
    enrolledCount: 72
  }
];

// Current student profile (loaded from localStorage or backend)
const currentStudent = (() => {
  try {
    const u = JSON.parse(localStorage.getItem('placementUser') || '{}');
    return {
      name: u.name || "Student",
      academicYear: u.academicYear || "III",
      department: u.department || "CSE",
      batch: u.batch || "A",
      studentId: u.studentId || ""
    };
  } catch (e) {
    return { name: "Student", academicYear: "III", department: "CSE", batch: "A", studentId: "" };
  }
})();

// Function to filter sessions for current student
function getFilteredSessions(filters = {}) {
  let filtered = timetableSessions.filter(session =>
    session.academicYear === currentStudent.academicYear &&
    session.department === currentStudent.department &&
    session.batch === currentStudent.batch &&
    session.status === "published"
  );

  if (filters.sessionType && filters.sessionType !== "all") {
    filtered = filtered.filter(session => session.sessionType === filters.sessionType);
  }

  if (filters.mode && filters.mode !== "all") {
    filtered = filtered.filter(session => session.mode === filters.mode);
  }

  if (filters.dateRange && filters.dateRange !== "all") {
    const today = new Date();

    switch (filters.dateRange) {
      case "today":
        filtered = filtered.filter(session => {
          const sessionDate = new Date(session.date);
          return sessionDate.toDateString() === today.toDateString();
        });
        break;
      case "week":
        const weekFromNow = new Date();
        weekFromNow.setDate(weekFromNow.getDate() + 7);
        filtered = filtered.filter(session => {
          const sessionDate = new Date(session.date);
          return sessionDate >= today && sessionDate <= weekFromNow;
        });
        break;
      case "month":
        const monthFromNow = new Date();
        monthFromNow.setMonth(monthFromNow.getMonth() + 1);
        filtered = filtered.filter(session => {
          const sessionDate = new Date(session.date);
          return sessionDate >= today && sessionDate <= monthFromNow;
        });
        break;
      case "upcoming":
        filtered = filtered.filter(session => {
          const sessionDate = new Date(session.date);
          return sessionDate >= today;
        });
        break;
    }
  }

  filtered.sort((a, b) => {
    const dateA = new Date(`${a.date}T${a.startTime}`);
    const dateB = new Date(`${b.date}T${b.startTime}`);
    return dateA - dateB;
  });

  return filtered;
}

function formatDisplayDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDisplayTime(timeStr) {
  const [hours, minutes] = timeStr.split(':');
  const date = new Date();
  date.setHours(parseInt(hours), parseInt(minutes));
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function getSessionTypeDisplay(sessionType) {
  const typeMap = {
    'assessment': 'Assessment', 'coding_test': 'Coding Test', 'interview_preparation': 'Interview Prep',
    'placement_training': 'Placement Training', 'mock_test': 'Mock Test', 'aptitude_test': 'Aptitude Test',
    'technical_training': 'Technical Training', 'soft_skills': 'Soft Skills', 'group_discussion': 'Group Discussion',
    'resume_workshop': 'Resume Workshop'
  };
  return typeMap[sessionType] || sessionType;
}

function getSessionIcon(sessionType) {
  const iconMap = {
    'assessment': '📝', 'coding_test': '💻', 'interview_preparation': '🎤',
    'placement_training': '🎯', 'mock_test': '🧪', 'aptitude_test': '🧠',
    'technical_training': '⚙️', 'soft_skills': '👥', 'group_discussion': '💬',
    'resume_workshop': '📄'
  };
  return iconMap[sessionType] || '📅';
}

function timetableCard(session) {
  const dateDisplay = formatDisplayDate(session.date);
  const timeDisplay = `${formatDisplayTime(session.startTime)} - ${formatDisplayTime(session.endTime)}`;
  const sessionTypeDisplay = getSessionTypeDisplay(session.sessionType);
  const sessionIcon = getSessionIcon(session.sessionType);

  let venueDisplay = session.venue;
  if (session.mode === 'online' && session.meetingLink) {
    venueDisplay = `<a href="${session.meetingLink}" target="_blank" class="online-link">${session.venue} →</a>`;
  }

  const monitoringBadge = session.monitoringRequired
    ? `<span class="pill warning" title="Camera & microphone monitoring required">👁️ Monitored</span>`
    : `<span class="pill neutral">No Monitoring</span>`;

  const enrollButton = session.enrolledCount < session.maxParticipants
    ? `<button class="small-btn" onclick="enrollInSession('${session.id}')" title="Enroll in this session">Enroll</button>`
    : `<button class="small-btn disabled" disabled title="Session is full">Full</button>`;

  return `
    <article class="timetable-card">
      <div class="timetable-header">
        <div class="session-icon">${sessionIcon}</div>
        <div class="session-title">
          <h3>${session.title}</h3>
          <div class="session-meta">
            <span class="pill ${session.sessionType}">${sessionTypeDisplay}</span>
            ${monitoringBadge}
            <span class="pill ${session.mode}">${session.mode === 'online' ? '🌐 Online' : '🏛️ In-person'}</span>
          </div>
        </div>
      </div>
      <div class="timetable-body">
        <div class="timetable-details">
          <div class="detail-item"><span class="detail-label">📅 Date</span><span class="detail-value">${dateDisplay}</span></div>
          <div class="detail-item"><span class="detail-label">⏰ Time</span><span class="detail-value">${timeDisplay} (${session.durationMinutes} mins)</span></div>
          <div class="detail-item"><span class="detail-label">📍 Venue</span><span class="detail-value">${venueDisplay}</span></div>
          <div class="detail-item"><span class="detail-label">👥 Capacity</span><span class="detail-value">${session.enrolledCount}/${session.maxParticipants}</span></div>
        </div>
        ${session.description ? `<div class="session-description"><p>${session.description}</p></div>` : ''}
      </div>
      <div class="timetable-footer">
        <div class="footer-actions">
          ${enrollButton}
          ${session.monitoringRequired && session.sessionType === 'assessment' ?
      `<button class="small-btn btn-primary" onclick="startAssessment('${session.id}')" title="Start assessment with monitoring">Start Assessment</button>` :
      `<button class="small-btn" onclick="viewSessionDetails('${session.id}')">View Details</button>`
    }
        </div>
      </div>
    </article>
  `;
}

function renderTimetable(filters = {}) {
  const container = document.getElementById('timetableContainer');
  if (!container) return;

  const filteredSessions = getFilteredSessions(filters);

  if (filteredSessions.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📅</div>
        <h3>No sessions scheduled</h3>
        <p>There are no placement sessions scheduled for your ${currentStudent.academicYear} Year ${currentStudent.department} department.</p>
      </div>
    `;
    return;
  }

  let html = '<div class="timetable-grid">';
  filteredSessions.forEach(session => { html += timetableCard(session); });
  html += '</div>';

  const sessionCount = document.getElementById('sessionCount');
  if (sessionCount) sessionCount.textContent = filteredSessions.length;

  container.innerHTML = html;
}

function filterTimetable(type, value, button = null) {
  if (button) {
    document.querySelectorAll('.filter').forEach(btn => btn.classList.remove('active'));
    button.classList.add('active');
  }

  const filters = {
    sessionType: document.querySelector('#sessionTypeFilter')?.value || 'all',
    mode: document.querySelector('#modeFilter')?.value || 'all',
    dateRange: document.querySelector('#dateRangeFilter')?.value || 'all'
  };

  if (type === 'sessionType') filters.sessionType = value;
  if (type === 'mode') filters.mode = value;
  if (type === 'dateRange') filters.dateRange = value;

  renderTimetable(filters);
}

function enrollInSession(sessionId) {
  const session = timetableSessions.find(s => s.id === sessionId);
  if (!session) { alert('Session not found.'); return; }
  if (session.enrolledCount >= session.maxParticipants) { alert('This session is already full.'); return; }

  session.enrolledCount++;
  alert(`Successfully enrolled in "${session.title}"!\n\nDate: ${formatDisplayDate(session.date)}\nTime: ${formatDisplayTime(session.startTime)}\nVenue: ${session.venue}`);
  renderTimetable();
}

function viewSessionDetails(sessionId) {
  const session = timetableSessions.find(s => s.id === sessionId);
  if (!session) { alert('Session not found.'); return; }

  const dateDisplay = formatDisplayDate(session.date);
  const timeDisplay = `${formatDisplayTime(session.startTime)} - ${formatDisplayTime(session.endTime)}`;
  const sessionTypeDisplay = getSessionTypeDisplay(session.sessionType);

  let detailsHtml = `
    <div class="session-details-modal">
      <h3>${session.title}</h3>
      <div class="details-grid">
        <div class="detail-item"><strong>Session Type:</strong> ${sessionTypeDisplay}</div>
        <div class="detail-item"><strong>Date:</strong> ${dateDisplay}</div>
        <div class="detail-item"><strong>Time:</strong> ${timeDisplay} (${session.durationMinutes} minutes)</div>
        <div class="detail-item"><strong>Mode:</strong> ${session.mode === 'online' ? '🌐 Online' : '🏛️ In-person'}</div>
        <div class="detail-item"><strong>Venue:</strong> ${session.venue}</div>
        <div class="detail-item"><strong>Capacity:</strong> ${session.enrolledCount}/${session.maxParticipants} enrolled</div>
        <div class="detail-item"><strong>Academic Year:</strong> ${session.academicYear} Year</div>
        <div class="detail-item"><strong>Department:</strong> ${session.department}</div>
        <div class="detail-item"><strong>Batch:</strong> ${session.batch}</div>
      </div>
      ${session.description ? `<div class="description-section"><h4>Description</h4><p>${session.description}</p></div>` : ''}
      ${session.monitoringRequired ? `<div class="monitoring-notice"><h4>📹 Monitoring Notice</h4><p>This session requires camera and microphone access for monitoring purposes. Your participation will be monitored to ensure academic integrity.</p></div>` : ''}
      <div class="modal-actions">
        ${session.enrolledCount < session.maxParticipants ?
      `<button class="btn btn-primary" onclick="enrollInSession('${sessionId}'); closeModal()">Enroll Now</button>` :
      `<button class="btn btn-secondary" disabled>Session Full</button>`
    }
        <button class="btn btn-outline" onclick="closeModal()">Close</button>
      </div>
    </div>
  `;

  showModal(session.title, detailsHtml);
}

function startAssessment(sessionId) {
  const session = timetableSessions.find(s => s.id === sessionId);
  if (!session) { alert('Assessment session not found.'); return; }
  if (!session.monitoringRequired) { alert('This session does not require monitoring.'); return; }

  if (session.enrolledCount === 0) {
    const enroll = confirm(`You need to enroll in "${session.title}" before starting the assessment. Would you like to enroll now?`);
    if (enroll) enrollInSession(sessionId);
    return;
  }

  const instructionsHtml = `
    <div class="assessment-instructions">
      <div class="instruction-header">
        <h3>${session.title}</h3>
        <div class="session-info">
          <span>📅 ${formatDisplayDate(session.date)}</span>
          <span>⏰ ${formatDisplayTime(session.startTime)}</span>
          <span>⏱️ ${session.durationMinutes} minutes</span>
        </div>
      </div>
      <div class="instructions-content">
        <h4>Assessment Instructions</h4>
        <ol>
          <li>This is a monitored assessment that requires camera and microphone access.</li>
          <li>Ensure you are in a well-lit, quiet environment with a stable internet connection.</li>
          <li>You must keep your camera and microphone ON throughout the assessment.</li>
          <li>Do not switch tabs, open new windows, or use copy/paste functions during the assessment.</li>
          <li>Any suspicious activity will be logged and reviewed by the CDC.</li>
          <li>The timer will start only after you grant camera and microphone permissions.</li>
        </ol>
        <div class="monitoring-requirements">
          <h4>📹 Monitoring Requirements</h4>
          <div class="requirements-list">
            <div class="requirement-item"><span class="req-icon">🎥</span><span class="req-text">Camera access required</span></div>
            <div class="requirement-item"><span class="req-icon">🎤</span><span class="req-text">Microphone access required</span></div>
            <div class="requirement-item"><span class="req-icon">🔒</span><span class="req-text">Secure browser environment</span></div>
            <div class="requirement-item"><span class="req-icon">⚠️</span><span class="req-text">Tab switching will be logged</span></div>
          </div>
        </div>
        <div class="privacy-notice">
          <h4>🔒 Privacy Notice</h4>
          <p>Your camera and microphone streams are used only for live monitoring during the assessment. No audio or video recordings are stored permanently. Event logs are retained for academic integrity review.</p>
        </div>
      </div>
      <div class="consent-section">
        <label class="consent-checkbox">
          <input type="checkbox" id="assessmentConsent">
          <span>I understand and consent to camera/microphone monitoring for this assessment.</span>
        </label>
      </div>
      <div class="assessment-actions">
        <button class="btn btn-primary" id="startAssessmentBtn" disabled onclick="initializeAssessmentMonitoring('${sessionId}')">
          Start Assessment with Monitoring
        </button>
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      </div>
    </div>
  `;

  showModal('Assessment Instructions', instructionsHtml);

  setTimeout(() => {
    const consentCheckbox = document.getElementById('assessmentConsent');
    const startBtn = document.getElementById('startAssessmentBtn');
    if (consentCheckbox && startBtn) {
      consentCheckbox.addEventListener('change', function () {
        startBtn.disabled = !this.checked;
      });
    }
  }, 100);
}

function initializeAssessmentMonitoring(sessionId) {
  const session = timetableSessions.find(s => s.id === sessionId);
  if (!session) return;
  closeModal();
  alert(`Assessment monitoring will be initialized for "${session.title}". Navigate to My Tasks and click "Start Task" for the actual monitored assessment.`);
}

function requestMediaPermissions(sessionId) {
  const session = timetableSessions.find(s => s.id === sessionId);
  if (!session) return;

  const cameraStatus = document.getElementById('cameraStatus');
  const microphoneStatus = document.getElementById('microphoneStatus');
  const permissionStatus = document.getElementById('permissionStatus');
  const grantBtn = document.getElementById('grantPermissionBtn');
  const cameraPreview = document.getElementById('cameraPreview');

  if (cameraStatus) cameraStatus.innerHTML = '<span class="status-icon">🎥</span><span class="status-text">Camera: Requesting access...</span>';
  if (microphoneStatus) microphoneStatus.innerHTML = '<span class="status-icon">🎤</span><span class="status-text">Microphone: Requesting access...</span>';
  if (permissionStatus) permissionStatus.innerHTML = '<div class="loading-spinner"></div><p>Requesting camera and microphone permissions...</p>';
  if (grantBtn) grantBtn.disabled = true;

  navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
    audio: true
  })
    .then(stream => {
      if (cameraStatus) cameraStatus.innerHTML = '<span class="status-icon">✅</span><span class="status-text" style="color: #10b981;">Camera: Connected</span>';
      if (microphoneStatus) microphoneStatus.innerHTML = '<span class="status-icon">✅</span><span class="status-text" style="color: #10b981;">Microphone: Connected</span>';
      if (permissionStatus) permissionStatus.innerHTML = '<div class="success-icon">✓</div><p style="color: #10b981;">Camera and microphone access granted!</p>';

      if (cameraPreview) {
        cameraPreview.innerHTML = '';
        const video = document.createElement('video');
        video.autoplay = true;
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;
        cameraPreview.appendChild(video);

        const label = document.createElement('div');
        label.className = 'preview-label';
        label.textContent = 'Live Camera Preview';
        cameraPreview.appendChild(label);
      }

      window.currentMediaStream = stream;

      if (grantBtn) {
        grantBtn.textContent = 'Assessment in Progress';
        grantBtn.className = 'btn btn-success';
        grantBtn.disabled = true;
      }
    })
    .catch(error => {
      console.error('Error accessing media devices:', error);

      if (cameraStatus) cameraStatus.innerHTML = '<span class="status-icon">❌</span><span class="status-text" style="color: #ef4444;">Camera: Access denied</span>';
      if (microphoneStatus) microphoneStatus.innerHTML = '<span class="status-icon">❌</span><span class="status-text" style="color: #ef4444;">Microphone: Access denied</span>';

      let errorMessage = 'Could not access camera and microphone. ';
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        errorMessage += 'Please allow camera and microphone access in your browser settings and try again.';
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        errorMessage += 'No camera or microphone found. Please connect a camera and microphone.';
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        errorMessage += 'Camera or microphone is already in use by another application.';
      } else {
        errorMessage += 'Technical error: ' + error.message;
      }

      if (permissionStatus) {
        permissionStatus.innerHTML = `
          <div class="error-icon">⚠️</div>
          <p style="color: #ef4444;">${errorMessage}</p>
          <button class="btn btn-outline btn-sm" onclick="requestMediaPermissions('${sessionId}')">Retry</button>
        `;
      }

      if (grantBtn) {
        grantBtn.disabled = false;
        grantBtn.textContent = 'Retry Camera & Microphone Access';
      }
    });
}

function exitAssessment() {
  if (window.currentMediaStream) {
    window.currentMediaStream.getTracks().forEach(t => t.stop());
    window.currentMediaStream = null;
  }
  window.location.reload();
}


// --- Event Management Functions ---

// Global events array (in real app, this would come from backend)
let allEvents = [
  { 
    id: 'EVT001',
    date: "25", 
    month: "SEP", 
    title: "Aptitude Assessment", 
    detail: "III Year • CSE", 
    time: "10:00 AM", 
    state: "Active",
    type: "Aptitude Test",
    company: "CareerBridge",
    location: "Computer Lab 1",
    description: "General aptitude test for placement preparation",
    duration: "2",
    targetYear: "III Year",
    targetDepartment: "CSE",
    maxParticipants: 100
  },
  { 
    id: 'EVT002',
    date: "28", 
    month: "SEP", 
    title: "Coding Challenge", 
    detail: "III Year • CSE / IT", 
    time: "2:00 PM", 
    state: "Upcoming",
    type: "Coding Challenge",
    company: "TechCorp",
    location: "Programming Lab",
    description: "Algorithm and data structures coding challenge",
    duration: "3",
    targetYear: "III Year",
    targetDepartment: "All Departments",
    maxParticipants: 150
  },
  { 
    id: 'EVT003',
    date: "05", 
    month: "OCT", 
    title: "TCS Campus Drive", 
    detail: "IV Year • All Branches", 
    time: "9:00 AM", 
    state: "Upcoming",
    type: "Placement Drive",
    company: "TCS",
    location: "Main Auditorium",
    description: "Tata Consultancy Services campus recruitment drive",
    duration: "5",
    targetYear: "IV Year",
    targetDepartment: "All Departments",
    maxParticipants: 300
  }
];

// Enhanced event card with more details
function eventCardEnhanced(e) {
  return `
    <article class="event-card-enhanced" data-event-id="${e.id}">
      <div class="date-box">
        <b>${e.date}</b>
        <small>${e.month}</small>
      </div>
      <div class="event-info">
        <div class="event-header">
          <h3>${e.title}</h3>
          <div class="event-actions">
            <button class="icon-btn small" onclick="editEvent('${e.id}')" title="Edit">✏️</button>
            <button class="icon-btn small" onclick="deleteEvent('${e.id}')" title="Delete">🗑️</button>
          </div>
        </div>
        <p>${e.detail}</p>
        <div class="event-meta">
          <small>📅 ${e.time} • ⏰ ${e.duration} hours</small>
          <small>🏢 ${e.company || 'CareerBridge'} • 📍 ${e.location}</small>
        </div>
      </div>
      <mark class="pill ${e.state === "Active" ? "done" : e.state === "Completed" ? "neutral" : "neutral"}">
        ${e.state}
      </mark>
    </article>
  `;
}

// Show event creation form
function showCreateForm() {
  const formSection = document.getElementById('eventCreationForm');
  const listSection = document.getElementById('eventListSection');
  
  if (formSection && listSection) {
    formSection.style.display = 'block';
    listSection.style.display = 'none';
    
    // Set default date to today
    const today = new Date();
    const formattedDate = today.toISOString().split('T')[0];
    const eventDateInput = document.getElementById('eventDate');
    if (eventDateInput) {
      eventDateInput.value = formattedDate;
      eventDateInput.min = formattedDate; // Can't create events in the past
    }
  }
}

// Show event list
function showEventList() {
  const formSection = document.getElementById('eventCreationForm');
  const listSection = document.getElementById('eventListSection');
  
  if (formSection && listSection) {
    formSection.style.display = 'none';
    listSection.style.display = 'block';
    renderEvents();
  }
}

// Create new event
async function createEvent(e) {
  e.preventDefault();
  
  const form = e.target;
  const formData = new FormData(form);
  
  // Get form values
  const title = formData.get('title');
  const type = formData.get('type');
  const company = formData.get('company');
  const location = formData.get('location');
  const description = formData.get('description');
  const date = formData.get('date');
  const time = formData.get('time');
  const duration = formData.get('duration') || '2';
  const status = formData.get('status');
  const targetYear = formData.get('targetYear');
  const targetDepartment = formData.get('targetDepartment');
  const targetSection = formData.get('targetSection');
  const maxParticipants = formData.get('maxParticipants');
  const contactPerson = formData.get('contactPerson');
  const contactEmail = formData.get('contactEmail');
  const registrationLink = formData.get('registrationLink');
  const materials = formData.get('materials');
  
  // Validate required fields
  if (!title || !type || !location || !date || !time || !status || !targetYear) {
    showModal('Validation Error', '<div style="color: #ef4444; text-align: center;">Please fill all required fields (*)</div>');
    return;
  }
  
  try {
    // Parse date
    const eventDate = new Date(date);
    const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const month = monthNames[eventDate.getMonth()];
    const day = eventDate.getDate().toString();
    
    // Format time
    const timeParts = time.split(':');
    let hours = parseInt(timeParts[0]);
    const minutes = timeParts[1];
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    const formattedTime = `${hours}:${minutes} ${ampm}`;
    
    // Create event object
    const newEvent = {
      id: 'EVT' + (allEvents.length + 1).toString().padStart(3, '0'),
      date: day,
      month: month,
      title: title,
      detail: `${targetYear} • ${targetDepartment === 'All Departments' ? 'All Branches' : targetDepartment}`,
      time: formattedTime,
      state: status,
      type: type,
      company: company || 'CareerBridge',
      location: location,
      description: description || '',
      duration: duration,
      targetYear: targetYear,
      targetDepartment: targetDepartment,
      targetSection: targetSection,
      maxParticipants: maxParticipants ? parseInt(maxParticipants) : null,
      contactPerson: contactPerson || '',
      contactEmail: contactEmail || '',
      registrationLink: registrationLink || '',
      materials: materials || ''
    };
    
    // In real app, this would be an API call
    allEvents.unshift(newEvent); // Add to beginning of array
    
    // Show success message
    showModal('Event Created', `
      <div style="text-align: center; padding: 20px;">
        <div style="font-size: 48px; color: #0d8b55; margin-bottom: 15px;">✅</div>
        <h3 style="margin-bottom: 10px;">Event Created Successfully!</h3>
        <p style="color: #647c70; margin-bottom: 20px;">
          <strong>${title}</strong><br>
          ${day} ${month} • ${formattedTime}<br>
          ${location}
        </p>
        <div style="display: flex; gap: 10px; justify-content: center;">
          <button onclick="closeModal(); showEventList()" class="btn btn-primary">
            View Events
          </button>
          <button onclick="closeModal(); resetEventForm()" class="btn btn-outline">
            Create Another
          </button>
        </div>
      </div>
    `);
    
    // Reset form
    resetEventForm();
    
    // Update event displays
    renderEvents();
    
  } catch (error) {
    console.error('Error creating event:', error);
    showModal('Error', `<div style="color: #ef4444; text-align: center;">Failed to create event: ${error.message}</div>`);
  }
}

// Reset event form
function resetEventForm() {
  const form = document.getElementById('createEventForm');
  if (form) {
    form.reset();
    
    // Set default date to today
    const today = new Date();
    const formattedDate = today.toISOString().split('T')[0];
    const eventDateInput = document.getElementById('eventDate');
    if (eventDateInput) {
      eventDateInput.value = formattedDate;
      eventDateInput.min = formattedDate;
    }
    
    // Set default values
    document.getElementById('eventDuration').value = '2';
    document.getElementById('eventStatus').value = 'Upcoming';
    document.getElementById('targetYear').value = 'III Year';
    document.getElementById('targetDepartment').value = 'All Departments';
    document.getElementById('targetSection').value = 'All Sections';
  }
}

// Render events in the list
function renderEvents() {
  // Update CDC events page
  const cdcAllEvents = document.getElementById('cdcAllEvents');
  if (cdcAllEvents) {
    cdcAllEvents.innerHTML = allEvents.map(eventCardEnhanced).join('');
  }
  
  // Update other event displays
  const cdcEvents = document.getElementById('cdcUpcomingEvents');
  if (cdcEvents) {
    const upcomingEvents = allEvents.filter(e => e.state === 'Upcoming' || e.state === 'Active');
    cdcEvents.innerHTML = upcomingEvents.slice(0, 3).map(eventCard).join('');
  }
  
  const dashEvents = document.getElementById('dashboardEvents');
  if (dashEvents) {
    dashEvents.innerHTML = allEvents.slice(0, 3).map(eventCard).join('');
  }
  
  const allEventsList = document.getElementById('allEvents');
  if (allEventsList) {
    allEventsList.innerHTML = allEvents.map(eventCard).join('');
  }
}

// Edit event
function editEvent(eventId) {
  const event = allEvents.find(e => e.id === eventId);
  if (!event) return;
  
  // Show edit form (in a real app, this would populate the form)
  showModal('Edit Event', `
    <div style="padding: 20px;">
      <h3 style="margin-bottom: 15px;">Edit Event: ${event.title}</h3>
      <p>Event editing functionality would go here.</p>
      <p>In a full implementation, this would load the event data into the form for editing.</p>
      <div style="margin-top: 20px; text-align: center;">
        <button onclick="closeModal()" class="btn btn-primary">OK</button>
      </div>
    </div>
  `);
}

// Delete event
function deleteEvent(eventId) {
  const event = allEvents.find(e => e.id === eventId);
  if (!event) return;
  
  showModal('Delete Event', `
    <div style="padding: 20px; text-align: center;">
      <div style="font-size: 48px; color: #ef4444; margin-bottom: 15px;">⚠️</div>
      <h3 style="margin-bottom: 10px;">Delete Event?</h3>
      <p style="color: #647c70; margin-bottom: 20px;">
        Are you sure you want to delete:<br>
        <strong>${event.title}</strong><br>
        ${event.date} ${event.month} • ${event.time}
      </p>
      <p style="font-size: 12px; color: #83958d; margin-bottom: 20px;">
        This action cannot be undone.
      </p>
      <div style="display: flex; gap: 10px; justify-content: center;">
        <button onclick="confirmDeleteEvent('${eventId}')" class="btn btn-danger">
          Delete
        </button>
        <button onclick="closeModal()" class="btn btn-outline">
          Cancel
        </button>
      </div>
    </div>
  `);
}

// Confirm delete event
function confirmDeleteEvent(eventId) {
  // Remove from array
  const index = allEvents.findIndex(e => e.id === eventId);
  if (index !== -1) {
    allEvents.splice(index, 1);
  }
  
  // Update displays
  renderEvents();
  
  // Show success message
  showModal('Event Deleted', `
    <div style="text-align: center; padding: 20px;">
      <div style="font-size: 48px; color: #0d8b55; margin-bottom: 15px;">✅</div>
      <h3 style="margin-bottom: 10px;">Event Deleted</h3>
      <p style="color: #647c70;">The event has been successfully deleted.</p>
      <div style="margin-top: 20px;">
        <button onclick="closeModal()" class="btn btn-primary">OK</button>
      </div>
    </div>
  `);
}

// Initialize event management
function initEventManagement() {
  // Set default date for new events
  const today = new Date();
  const formattedDate = today.toISOString().split('T')[0];
  const eventDateInput = document.getElementById('eventDate');
  if (eventDateInput) {
    eventDateInput.value = formattedDate;
    eventDateInput.min = formattedDate;
  }
  
  // Render events
  renderEvents();
  
  // Show create form by default if we're on the events page
  const isEventsPage = window.location.pathname.includes('cdc-events.html');
  if (isEventsPage) {
    // Check if we should show form or list
    const urlParams = new URLSearchParams(window.location.search);
    const view = urlParams.get('view');
    
    if (view === 'list') {
      showEventList();
    } else {
      showCreateForm();
    }
  }
}

// Add to existing init function
document.addEventListener("DOMContentLoaded", async () => {
  initSidebar();
  await renderData();
  injectQuestionManager();
  
  // Initialize event management
  initEventManagement();
  
  document.querySelectorAll(".modal").forEach(m => m.addEventListener("click", e => { if (e.target === m) closeModals() }));
});

// --- Registration Functions ---
function openRegistration() {
  closeModals();
  const modal = document.getElementById('registrationModal');
  if (modal) {
    modal.classList.add('show');
    // Reset form
    document.getElementById('registrationForm').reset();
    document.getElementById('registrationError').textContent = '';
    document.getElementById('registrationSuccess').style.display = 'none';
  }
}

async function handleRegistration(e) {
  e.preventDefault();
  
  // Get form values
  const name = document.getElementById('regName').value.trim();
  const registerNumber = document.getElementById('regRegisterNumber').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const studentId = document.getElementById('regStudentId').value.trim();
  const password = document.getElementById('regPassword').value;
  const confirmPassword = document.getElementById('regConfirmPassword').value;
  const department = document.getElementById('regDepartment').value;
  const academicYear = document.getElementById('regAcademicYear').value;
  const section = document.getElementById('regSection').value;
  const batch = document.getElementById('regBatch').value.trim();
  const cgpa = document.getElementById('regCgpa').value;
  const consent = document.getElementById('regConsent').checked;
  
  // Validate consent
  if (!consent) {
    showRegistrationError('You must agree to the terms and conditions to register.');
    return;
  }
  
  // Validate institutional email
  if (!email.endsWith('@kpriet.ac.in')) {
    showRegistrationError('Only institutional email addresses (@kpriet.ac.in) are allowed for registration.');
    return;
  }
  
  // Show loading state
  const submitBtn = document.getElementById('regSubmitBtn');
  const submitText = document.getElementById('regSubmitText');
  const loading = document.getElementById('regLoading');
  submitBtn.disabled = true;
  submitText.style.display = 'none';
  loading.style.display = 'inline-block';
  
  try {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        registerNumber,
        email,
        studentId,
        password,
        confirmPassword,
        role: 'student',
        department,
        academicYear,
        section,
        batch,
        cgpa: cgpa ? parseFloat(cgpa) : undefined
      })
    });
    
    const data = await response.json();
    
    if (response.ok && data.success) {
      // Registration successful
      document.getElementById('registrationError').textContent = '';
      document.getElementById('registrationSuccess').textContent = data.message || 'Registration successful! You can now login.';
      document.getElementById('registrationSuccess').style.display = 'block';
      
      // Auto-login after successful registration
      setTimeout(() => {
        // Store token and user data
        localStorage.setItem('jwt', data.token);
        localStorage.setItem('placementUser', JSON.stringify(data.user));
        
        // Redirect to student dashboard
        window.location.href = 'student.html';
      }, 2000);
      
    } else {
      // Registration failed
      showRegistrationError(data.message || 'Registration failed. Please try again.');
    }
    
  } catch (error) {
    console.error('Registration error:', error);
    showRegistrationError('Network error. Please check your connection and try again.');
  } finally {
    // Reset button state
    submitBtn.disabled = false;
    submitText.style.display = 'inline-block';
    loading.style.display = 'none';
  }
}

function showRegistrationError(message) {
  const errorEl = document.getElementById('registrationError');
  errorEl.textContent = message;
  errorEl.style.display = 'block';
  document.getElementById('registrationSuccess').style.display = 'none';
}

// Update openLogin function to handle registration link
function openLogin(role) {
  closeModals();
  const m = document.getElementById("loginModal");
  if (!m) return;
  
  m.dataset.role = role;
  document.getElementById("loginTitle").textContent = role === "cdc" ? "CDC Login" : "Student Login";
  document.getElementById("loginIcon").textContent = role === "cdc" ? "🏢" : "👨‍🎓";
  document.getElementById("loginSub").textContent = role === "cdc" 
    ? "Enter CDC credentials to continue." 
    : "Enter student credentials to continue.";
  
  // Update demo credentials
  const demoText = document.getElementById("demoText");
  if (role === "cdc") {
    demoText.textContent = "cdc@placementpro.com / cdc123";
  } else {
    demoText.textContent = "student@placementpro.com / student123";
  }
  
  // Show/hide registration link
  const registerLink = document.querySelector('.register-link');
  if (registerLink) {
    registerLink.style.display = role === 'student' ? 'block' : 'none';
  }
  
  m.classList.add("show");
}