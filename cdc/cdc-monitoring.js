/* ===== CDC Monitoring Dashboard JavaScript ===== */

const API_URL = 'http://localhost:5000';
let monitoringData = [];
let refreshTimer = null;

function getToken() { return localStorage.getItem('jwt'); }
function authHeaders() { return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + getToken() }; }

document.addEventListener('DOMContentLoaded', () => {
  loadMonitoringDashboard();
  // Auto-refresh every 30 seconds
  refreshTimer = setInterval(loadMonitoringDashboard, 30000);
});

async function loadMonitoringDashboard() {
  try {
    const res = await fetch(`${API_URL}/api/monitoring/cdc/dashboard`, { headers: authHeaders() });
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        window.location.href = '../index.html';
        return;
      }
      throw new Error('Failed to load');
    }
    const data = await res.json();
    updateSummaryCards(data.summary);
    monitoringData = data.monitoringData || [];
    renderMonitoringTable(monitoringData);
  } catch (e) {
    console.error('Dashboard load error:', e);
    document.getElementById('monitoringTableBody').innerHTML =
      '<tr><td colspan="7" style="text-align:center;padding:30px;color:#83958d;">No monitoring data available yet. Data will appear when students start assessments.</td></tr>';
  }
}

function refreshDashboard() {
  loadMonitoringDashboard();
}

function updateSummaryCards(summary) {
  document.getElementById('statTotal').textContent = summary.totalAssigned || 0;
  document.getElementById('statAttending').textContent = summary.currentlyAttending || 0;
  document.getElementById('statPresent').textContent = summary.present || 0;
  document.getElementById('statReview').textContent = summary.underReview || 0;
  document.getElementById('statAbsent').textContent = summary.absent || 0;
  document.getElementById('statSubmitted').textContent = summary.submitted || 0;
  document.getElementById('statCamera').textContent = summary.cameraInterruptions || 0;
  document.getElementById('statPhone').textContent = summary.phoneDetections || 0;
}

function renderMonitoringTable(data) {
  const tbody = document.getElementById('monitoringTableBody');
  if (!data || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:30px;color:#83958d;">No assessment records found. Data will appear when students start assessments.</td></tr>';
    return;
  }

  tbody.innerHTML = data.map(item => {
    const studentName = item.student ? item.student.name : 'Unknown';
    const regNo = item.student ? (item.student.registerNumber || item.student.studentId || '--') : '--';
    const taskTitle = item.task ? item.task.title : 'General Assessment';

    const attendancePill = getAttendancePill(item.attendance);
    const cameraPill = getCameraPill(item.cameraStatus);
    const monitoringPill = getMonitoringPill(item.monitoringStatus);

    return `<tr>
      <td><b>${studentName}</b></td>
      <td>${regNo}</td>
      <td>${taskTitle}</td>
      <td>${attendancePill}</td>
      <td>${cameraPill}</td>
      <td>${monitoringPill}</td>
      <td>
        <div class="action-btns">
          ${item.assessmentId ? `<button class="small-btn" onclick="viewDetails('${item.assessmentId}')">View Logs</button>` : ''}
          <button class="small-btn" onclick="openAttendanceReview('${item._id}', '${studentName}', '${item.attendance}')">Review</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

function getAttendancePill(status) {
  if (status === 'Present') return '<mark class="pill done">Present</mark>';
  if (status === 'Absent') return '<mark class="pill" style="background:#fef2f2;color:#b91c1c;">Absent</mark>';
  return '<mark class="pill pending">Under Review</mark>';
}

function getCameraPill(status) {
  if (status === 'connected') return '<mark class="pill done">Connected</mark>';
  if (status === 'disconnected') return '<mark class="pill" style="background:#fef2f2;color:#b91c1c;">Disconnected</mark>';
  return '<mark class="pill neutral">Not Started</mark>';
}

function getMonitoringPill(status) {
  if (status === 'Clean') return '<mark class="pill done">Clean</mark>';
  if (status === 'Suspicious') return '<mark class="pill" style="background:#fef2f2;color:#b91c1c;">Suspicious</mark>';
  if (status === 'Warning') return '<mark class="pill pending">Warning</mark>';
  if (status === 'Minor Issues') return '<mark class="pill" style="background:#fff8e6;color:#92680a;">Minor</mark>';
  return '<mark class="pill neutral">No Data</mark>';
}

function filterMonitoringTable() {
  const statusFilter = document.getElementById('filterStatus').value;
  const monFilter = document.getElementById('filterMonitoring').value;
  let filtered = monitoringData;
  if (statusFilter !== 'all') {
    filtered = filtered.filter(d => d.attendance === statusFilter);
  }
  if (monFilter !== 'all') {
    filtered = filtered.filter(d => d.monitoringStatus === monFilter);
  }
  renderMonitoringTable(filtered);
}

// View detailed monitoring logs
async function viewDetails(assessmentId) {
  const modal = document.getElementById('detailModal');
  const content = document.getElementById('detailModalContent');
  modal.classList.add('show');
  content.innerHTML = '<p style="text-align:center;padding:20px;">Loading monitoring logs...</p>';

  try {
    const res = await fetch(`${API_URL}/api/monitoring/cdc/${assessmentId}`, { headers: authHeaders() });
    const data = await res.json();

    let html = '';
    if (data.assessment) {
      const a = data.assessment;
      html += `<div style="margin-bottom:20px;">
        <h2 style="font-size:17px;margin-bottom:8px;">${a.task ? a.task.title : 'Assessment'}</h2>
        <p style="font-size:12px;color:#647c70;">Student: <b>${a.student ? a.student.name : 'Unknown'}</b> (${a.student ? a.student.registerNumber || a.student.studentId || '' : ''})</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px;">
          <div class="meta-item-sm"><small>Status</small><b>${a.status}</b></div>
          <div class="meta-item-sm"><small>Camera</small><b>${a.cameraStatus || 'N/A'}</b></div>
          <div class="meta-item-sm"><small>Score</small><b>${a.score !== undefined ? a.score : 'N/A'}</b></div>
          <div class="meta-item-sm"><small>Submission</small><b>${a.submissionStatus || 'N/A'}</b></div>
        </div>`;

      if (a.monitoringSummary) {
        const s = a.monitoringSummary;
        html += `<div style="margin-top:14px;padding:12px;background:#f4faf6;border-radius:8px;">
          <b style="font-size:11px;color:#0d8b55;">Monitoring Summary</b>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px;">
            <div><small style="font-size:9px;color:#83958d;">Face Absences</small><b style="display:block;">${s.faceAbsenceCount || 0}</b></div>
            <div><small style="font-size:9px;color:#83958d;">Camera Issues</small><b style="display:block;">${s.cameraInterruptionCount || 0}</b></div>
            <div><small style="font-size:9px;color:#83958d;">Phone Detections</small><b style="display:block;">${s.phoneDetectionCount || 0}</b></div>
          </div>
        </div>`;
      }
      html += '</div>';
    }

    // Event timeline
    if (data.events && data.events.length > 0) {
      html += '<h3 style="font-size:14px;margin-bottom:10px;">📋 Event Timeline</h3>';
      html += '<div class="event-timeline">';
      data.events.forEach(evt => {
        const time = new Date(evt.timestamp).toLocaleTimeString();
        const date = new Date(evt.timestamp).toLocaleDateString();
        const severityCls = evt.severity === 'high' ? 'error' : evt.severity === 'medium' ? 'warn' : 'ok';
        const iconMap = {
          faceMissing: '👤', faceRestored: '✅', cameraLost: '🎥', cameraRestored: '✅',
          phoneDetected: '📱', tabSwitch: '⚠️', warning: '⚠️'
        };
        html += `<div class="timeline-item ${severityCls}">
          <span class="tl-icon">${iconMap[evt.eventType] || '📝'}</span>
          <div class="tl-content">
            <b>${evt.eventType}</b>
            <span>${evt.details || ''}</span>
            <small>${date} ${time}</small>
          </div>
          <mark class="pill ${severityCls === 'error' ? '' : severityCls === 'warn' ? 'pending' : 'done'}" style="${severityCls === 'error' ? 'background:#fef2f2;color:#b91c1c;' : ''}">${evt.severity || 'medium'}</mark>
        </div>`;
      });
      html += '</div>';
    } else {
      html += '<p style="text-align:center;color:#83958d;padding:20px;">No monitoring events recorded for this assessment.</p>';
    }

    content.innerHTML = html;
  } catch (e) {
    console.error(e);
    content.innerHTML = '<p style="color:#ef4444;text-align:center;">Failed to load monitoring details.</p>';
  }
}

function closeDetailModal() {
  document.getElementById('detailModal').classList.remove('show');
}

// Attendance review
function openAttendanceReview(recordId, studentName, currentStatus) {
  document.getElementById('attendanceRecordId').value = recordId;
  document.getElementById('attendanceStudentName').textContent = `Student: ${studentName}`;
  document.getElementById('attendanceStatusSelect').value = currentStatus || 'Under Review';
  document.getElementById('attendanceReason').value = '';
  document.getElementById('attendanceModal').classList.add('show');
}

function closeAttendanceModal() {
  document.getElementById('attendanceModal').classList.remove('show');
}

async function saveAttendanceReview() {
  const recordId = document.getElementById('attendanceRecordId').value;
  const status = document.getElementById('attendanceStatusSelect').value;
  const reason = document.getElementById('attendanceReason').value;

  try {
    const res = await fetch(`${API_URL}/api/attendance/${recordId}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status, reason })
    });
    if (!res.ok) throw new Error('Update failed');
    alert('Attendance updated successfully!');
    closeAttendanceModal();
    loadMonitoringDashboard();
  } catch (e) {
    console.error(e);
    alert('Failed to update attendance. Please try again.');
  }
}
