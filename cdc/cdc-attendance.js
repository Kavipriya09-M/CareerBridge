// cdc-attendance.js - CDC Attendance Management Dashboard

let attendanceRecords = [];
let filteredRecords = [];

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    console.log('📊 Initializing CDC Attendance Dashboard...');
    
    // Set today's date as default
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('filterDate').value = today;
    
    // Load attendance data
    loadAttendanceData();
    
    // Auto-refresh every 2 minutes
    setInterval(() => {
        loadAttendanceData(true);
    }, 120000);
});

// Load attendance data from backend
async function loadAttendanceData(silent = false) {
    if (!silent) {
        showLoading(true);
    }
    
    try {
        const token = localStorage.getItem('jwt') || localStorage.getItem('token');
        
        if (!token) {
            console.error('No authentication token found');
            return;
        }
        
        const response = await fetch(`${API_URL}/api/attendance`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch attendance data');
        }
        
        const data = await response.json();
        attendanceRecords = data;
        
        console.log(`✅ Loaded ${attendanceRecords.length} attendance records`);
        
        // Apply current filters
        applyFilters();
        
    } catch (error) {
        console.error('❌ Error loading attendance:', error);
        showEmptyState('Error loading attendance data. Please try again.');
    } finally {
        if (!silent) {
            showLoading(false);
        }
    }
}

// Apply filters
function applyFilters() {
    const date = document.getElementById('filterDate').value;
    const department = document.getElementById('filterDepartment').value;
    const status = document.getElementById('filterStatus').value;
    const search = document.getElementById('filterSearch').value.toLowerCase().trim();
    
    filteredRecords = attendanceRecords.filter(record => {
        // Date filter
        if (date) {
            const recordDate = new Date(record.createdAt).toISOString().split('T')[0];
            if (recordDate !== date) return false;
        }
        
        // Department filter
        if (department && record.student?.department !== department) {
            return false;
        }
        
        // Status filter
        if (status && record.status !== status) {
            return false;
        }
        
        // Search filter
        if (search) {
            const studentName = (record.studentName || record.student?.name || '').toLowerCase();
            const registerNumber = (record.registerNumber || record.student?.registerNumber || '').toLowerCase();
            
            if (!studentName.includes(search) && !registerNumber.includes(search)) {
                return false;
            }
        }
        
        return true;
    });
    
    console.log(`📋 Filtered ${filteredRecords.length} records from ${attendanceRecords.length} total`);
    
    // Update display
    updateSummary();
    renderAttendanceTable();
}

// Clear all filters
function clearFilters() {
    document.getElementById('filterDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('filterDepartment').value = '';
    document.getElementById('filterStatus').value = '';
    document.getElementById('filterSearch').value = '';
    
    applyFilters();
}

// Update summary cards
function updateSummary() {
    const presentRecords = filteredRecords.filter(r => r.status === 'Present');
    const absentRecords = filteredRecords.filter(r => r.status === 'Absent');
    
    // Calculate average working hours
    let totalHours = 0;
    let countWithHours = 0;
    
    filteredRecords.forEach(record => {
        if (record.startTime && record.endTime) {
            const hours = calculateWorkingHours(record.startTime, record.endTime);
            if (hours > 0) {
                totalHours += hours;
                countWithHours++;
            }
        }
    });
    
    const avgHours = countWithHours > 0 ? (totalHours / countWithHours).toFixed(1) : 0;
    
    // Update UI
    document.getElementById('totalStudents').textContent = filteredRecords.length;
    document.getElementById('presentCount').textContent = presentRecords.length;
    document.getElementById('absentCount').textContent = absentRecords.length;
    document.getElementById('avgWorkingHours').textContent = `${avgHours}h`;
}

// Render attendance table
function renderAttendanceTable() {
    const tbody = document.getElementById('attendanceTableBody');
    const emptyState = document.getElementById('emptyState');
    const tableContainer = document.getElementById('attendanceTableContainer');
    
    if (filteredRecords.length === 0) {
        tableContainer.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    tableContainer.style.display = 'block';
    emptyState.style.display = 'none';
    
    // Sort by latest first
    const sortedRecords = [...filteredRecords].sort((a, b) => {
        return new Date(b.createdAt) - new Date(a.createdAt);
    });
    
    tbody.innerHTML = sortedRecords.map(record => {
        const studentName = record.studentName || record.student?.name || 'Unknown';
        const registerNumber = record.registerNumber || record.student?.registerNumber || 'N/A';
        const department = record.student?.department || 'N/A';
        
        const loginTime = record.startTime ? formatTime(record.startTime) : '--';
        const logoutTime = record.endTime ? formatTime(record.endTime) : 'Active';
        
        const workingHours = calculateWorkingHours(record.startTime, record.endTime);
        const workingHoursDisplay = workingHours > 0 ? `${workingHours}h` : '--';
        
        const lastActive = record.endTime ? formatRelativeTime(record.endTime) : 'Now';
        
        const statusClass = record.status === 'Present' ? 'status-present' : 'status-absent';
        const statusText = record.status || 'Unknown';
        
        return `
            <tr>
                <td><strong>${studentName}</strong></td>
                <td>${registerNumber}</td>
                <td>${department}</td>
                <td>${loginTime}</td>
                <td>${logoutTime}</td>
                <td><span class="working-hours">${workingHoursDisplay}</span></td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td>${lastActive}</td>
            </tr>
        `;
    }).join('');
}

// Calculate working hours
function calculateWorkingHours(startTime, endTime) {
    if (!startTime) return 0;
    
    const start = new Date(startTime);
    const end = endTime ? new Date(endTime) : new Date();
    
    const diffMs = end - start;
    const diffHours = diffMs / (1000 * 60 * 60);
    
    return Math.max(0, Math.round(diffHours * 10) / 10); // Round to 1 decimal
}

// Format time
function formatTime(timestamp) {
    if (!timestamp) return '--';
    
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}

// Format relative time
function formatRelativeTime(timestamp) {
    if (!timestamp) return '--';
    
    const now = new Date();
    const then = new Date(timestamp);
    const diffMs = now - then;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
}

// Show/hide loading state
function showLoading(show) {
    document.getElementById('loadingState').style.display = show ? 'block' : 'none';
    document.getElementById('attendanceTableContainer').style.display = show ? 'none' : 'block';
    document.getElementById('emptyState').style.display = 'none';
}

// Show empty state
function showEmptyState(message) {
    const emptyState = document.getElementById('emptyState');
    emptyState.style.display = 'block';
    emptyState.querySelector('p:last-child').textContent = message;
    
    document.getElementById('attendanceTableContainer').style.display = 'none';
    document.getElementById('loadingState').style.display = 'none';
}

// Refresh attendance data
function refreshAttendance() {
    console.log('🔄 Refreshing attendance data...');
    loadAttendanceData();
}

// Export attendance to CSV
function exportAttendance() {
    if (filteredRecords.length === 0) {
        alert('No records to export');
        return;
    }
    
    // Create CSV content
    const headers = ['Student Name', 'Register Number', 'Department', 'Login Time', 'Logout Time', 'Working Hours', 'Status', 'Date'];
    
    const rows = filteredRecords.map(record => {
        const studentName = record.studentName || record.student?.name || 'Unknown';
        const registerNumber = record.registerNumber || record.student?.registerNumber || 'N/A';
        const department = record.student?.department || 'N/A';
        const loginTime = record.startTime ? new Date(record.startTime).toLocaleString() : '--';
        const logoutTime = record.endTime ? new Date(record.endTime).toLocaleString() : 'Active';
        const workingHours = calculateWorkingHours(record.startTime, record.endTime);
        const status = record.status || 'Unknown';
        const date = new Date(record.createdAt).toLocaleDateString();
        
        return [studentName, registerNumber, department, loginTime, logoutTime, workingHours, status, date];
    });
    
    let csvContent = headers.join(',') + '\n';
    rows.forEach(row => {
        csvContent += row.map(field => `"${field}"`).join(',') + '\n';
    });
    
    // Download CSV
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    
    console.log('✅ Attendance exported to CSV');
}
