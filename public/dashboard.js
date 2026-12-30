import { initSemesterReset, updateSemesterReminder } from './modules/semester-reset.js';
import { attendanceStats } from './modules/calculator.js';
import { fetchDashboardData } from './modules/api.js';
import { getUserId, togglePasswordVisibility } from './modules/utils.js';
import { isDirty, getDirtyKeys, clearAllDirty, setSyncStatus, SyncStatus } from './modules/sync.js';
import {
    populateEditSubjects,
    addSubjectInput,
    deleteAllSubjects,
    getSubjectsToSave
} from './modules/subjects.js';
import {
    initTimetable,
    setAvailableSubjects,
    switchDay,
    addPeriod,
    getPeriodsData
} from './modules/timetable.js';
import {
    initCalendar,
    markAttendance,
    markWholeDay,
    openExtraClassModal,
    closeExtraClassModal,
    saveExtraClass,
    renderDayAttendance,
    updateAttendanceCacheNames,
    toggleStartMarker,
    getPendingLogsToSave,
    refreshLogsAfterSave
} from './modules/calendar.js';
import {
    saveProfile,
    copyUserId,
    openChangeEmailModal,
    closeChangeEmailModal,
    confirmChangeEmail,
    openChangePasswordModal,
    closeChangePasswordModal,
    requestPasswordOTP,
    confirmChangePassword
} from './modules/profile.js';
import { verifyTokenApi, saveSubjectsApi, saveTimetableApi, saveAttendanceLogApi } from './modules/api.js';
import { initTheme } from './modules/theme.js';


// Navigation is shared with the calendar and the contextual help links.
window.showSection = async (sectionId, navLink) => {
    if (document.getElementById(sectionId).style.display !== 'none') {
        window.closeSidebar();
        return true;
    }
    if (isDirty()) {
        const proceed = window.customConfirm ?
            await window.customConfirm("You have unsaved changes. Navigating away will discard them.", "Unsaved Changes", "warning", "Edit", "Discard") :
            confirm("You have unsaved changes. Click OK to discard, or Cancel to edit.");

        if (!proceed) {
            return false;
        }

        // User chose Discard
        clearAllDirty();
        window.refreshDashboard(); // Re-render DOM from server data
    }

    document.querySelectorAll('.content-section').forEach(sec => sec.style.display = 'none');
    document.getElementById(sectionId).style.display = 'block';

    document.querySelectorAll('.sidebar-nav a').forEach(link => {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
    });
    const activeLink = navLink ?? document.querySelector(`[data-section="${sectionId}"]`);
    activeLink?.classList.add('active');
    activeLink?.setAttribute('aria-current', 'page');
    document.getElementById('view-profile-link').classList.toggle('active', sectionId === 'profile-section');
    document.querySelector('.main-content').scrollTop = 0;

    window.closeSidebar();
    const heading = document.querySelector(`#${sectionId} h1`);
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    return true;
};

window.addSubjectInput = addSubjectInput;
window.deleteAllSubjects = deleteAllSubjects;
window.switchDay = switchDay;
window.addPeriod = addPeriod;
window.saveProfile = saveProfile;
window.copyUserId = copyUserId;
window.markAttendance = markAttendance;
window.markWholeDay = markWholeDay;
window.showAddExtraClassModal = openExtraClassModal;
window.closeExtraClassModal = closeExtraClassModal;
window.saveExtraClass = saveExtraClass;
window.renderDayAttendance = renderDayAttendance;
window.updateAttendanceCacheNames = updateAttendanceCacheNames;
window.toggleStartMarker = toggleStartMarker;

window.openHelp = async (target) => {
    if (!await window.showSection('help-section')) return;
    const element = document.getElementById(`help-${target}`);
    if (!element) return;
    element.scrollIntoView({ block: 'center' });
    element.classList.add('highlight-help');
    setTimeout(() => element.classList.remove('highlight-help'), 2000);
};

window.logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    window.location.href = '/';
};


async function initialize(userId) {
    // Initialize global refresh function
    window.refreshDashboard = (data = null, skipSections = []) => {
        if (data) {
            // Merge with existing data to prevent wiping other sections when only partial data is provided (optimistic UI)
            const mergedData = { ...window.latestDashboardData };
            if (data.subjects !== null && data.subjects !== undefined) mergedData.subjects = data.subjects;
            if (data.overall !== null && data.overall !== undefined) mergedData.overall = data.overall;
            if (data.timetable !== null && data.timetable !== undefined) mergedData.timetable = data.timetable;
            if (data.user !== null && data.user !== undefined) mergedData.user = data.user;

            renderDashboardUI(mergedData, skipSections);
            return;
        }
        loadDashboardData(userId, false);
    };

    // Always load fresh data from the server; no local cache for dashboard data
    loadDashboardData(userId, true);
}

function bindDashboardEvents() {
    document.addEventListener('click', event => {
        const shortcut = event.target.closest('[data-go]');
        if (shortcut) window.showSection(shortcut.dataset.go + '-section');
    });

    // 1. Sidebar Navigation Links
    document.querySelectorAll('.sidebar-nav a[data-section]').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const sectionId = link.getAttribute('data-section');
            window.showSection(sectionId, link);
        });
    });

    // 2. View Profile Link
    const viewProfileLink = document.getElementById('view-profile-link');
    if (viewProfileLink) {
        viewProfileLink.addEventListener('click', () => {
            window.showSection('profile-section', null);
        });
    }

    // 3. Logout Button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', window.logout);
    }

    // 4. Info Help Buttons
    document.querySelectorAll('.info-btn[data-help]').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-help');
            window.openHelp(target);
        });
    });

    // 5. Subjects Add Input Button
    const addSubjectInputBtn = document.getElementById('add-subject-input-btn');
    if (addSubjectInputBtn) {
        addSubjectInputBtn.addEventListener('click', () => {
            addSubjectInput();
            document.querySelector('#subjects-list .subject-input-row:last-child input').focus();
        });
    }

    // 6. Timetable Day Buttons
    document.querySelectorAll('.day-btn[data-day]').forEach(btn => {
        btn.addEventListener('click', () => {
            const day = btn.getAttribute('data-day');
            switchDay(day);
        });
    });

    // 7. Timetable Add Period Button
    const addPeriodBtn = document.getElementById('add-period-btn');
    if (addPeriodBtn) {
        addPeriodBtn.addEventListener('click', addPeriod);
    }

    // 8. Attendance Bulk Buttons
    const bulkPresentBtn = document.getElementById('bulk-present-btn');
    if (bulkPresentBtn) bulkPresentBtn.addEventListener('click', () => markWholeDay('present'));

    const bulkAbsentBtn = document.getElementById('bulk-absent-btn');
    if (bulkAbsentBtn) bulkAbsentBtn.addEventListener('click', () => markWholeDay('absent'));

    const bulkHolidayBtn = document.getElementById('bulk-holiday-btn');
    if (bulkHolidayBtn) bulkHolidayBtn.addEventListener('click', () => markWholeDay('holiday'));

    const bulkClearBtn = document.getElementById('bulk-clear-btn');
    if (bulkClearBtn) bulkClearBtn.addEventListener('click', () => markWholeDay('clear'));

    const addExtraClassBtn = document.getElementById('add-extra-class-btn');
    if (addExtraClassBtn) addExtraClassBtn.addEventListener('click', openExtraClassModal);

    const toggleMarkerBtn = document.getElementById('toggleMarkerBtn');
    if (toggleMarkerBtn) toggleMarkerBtn.addEventListener('click', toggleStartMarker);

    // 9. Profile Settings & Actions
    const copyUserIdContainer = document.getElementById('copy-user-id-container');
    if (copyUserIdContainer) {
        copyUserIdContainer.addEventListener('click', copyUserId);
    }

    const openChangeEmailBtn = document.getElementById('open-change-email-btn');
    if (openChangeEmailBtn) {
        openChangeEmailBtn.addEventListener('click', openChangeEmailModal);
    }

    const openChangePasswordBtn = document.getElementById('open-change-password-btn');
    if (openChangePasswordBtn) {
        openChangePasswordBtn.addEventListener('click', openChangePasswordModal);
    }

    const saveProfileBtn = document.getElementById('save-profile-btn');
    if (saveProfileBtn) {
        saveProfileBtn.addEventListener('click', saveProfile);
    }

    // 10. Modal Buttons
    const cancelChangeEmailBtn = document.getElementById('cancel-change-email-btn');
    if (cancelChangeEmailBtn) cancelChangeEmailBtn.addEventListener('click', closeChangeEmailModal);

    const confirmChangeEmailBtn = document.getElementById('confirm-change-email-btn');
    if (confirmChangeEmailBtn) {
        confirmChangeEmailBtn.addEventListener('click', function () {
            confirmChangeEmail(confirmChangeEmailBtn);
        });
    }

    const cancelChangePasswordBtn = document.getElementById('cancel-change-password-btn');
    if (cancelChangePasswordBtn) cancelChangePasswordBtn.addEventListener('click', closeChangePasswordModal);

    const btnRequestOtp = document.getElementById('btn-request-otp');
    if (btnRequestOtp) {
        btnRequestOtp.addEventListener('click', function () {
            requestPasswordOTP(btnRequestOtp);
        });
    }

    const newPasswordToggle = document.getElementById('new-password-toggle');
    if (newPasswordToggle) {
        newPasswordToggle.addEventListener('click', () => {
            togglePasswordVisibility('new-password-input', newPasswordToggle);
        });
    }

    const cancelChangePasswordStep2Btn = document.getElementById('cancel-change-password-step2-btn');
    if (cancelChangePasswordStep2Btn) cancelChangePasswordStep2Btn.addEventListener('click', closeChangePasswordModal);

    const btnConfirmPassword = document.getElementById('btn-confirm-password');
    if (btnConfirmPassword) {
        btnConfirmPassword.addEventListener('click', function () {
            confirmChangePassword(btnConfirmPassword);
        });
    }

    const cancelExtraClassBtn = document.getElementById('cancel-extra-class-btn');
    if (cancelExtraClassBtn) cancelExtraClassBtn.addEventListener('click', closeExtraClassModal);

    const confirmExtraClassBtn = document.getElementById('confirm-extra-class-btn');
    if (confirmExtraClassBtn) confirmExtraClassBtn.addEventListener('click', saveExtraClass);

    // 11. Global Save Button
    const globalSaveBtn = document.getElementById('global-save-btn');
    if (globalSaveBtn) {
        globalSaveBtn.addEventListener('click', saveAllChanges);
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    initTheme();
    bindDashboardEvents();
    initSemesterReset();

    const userId = getUserId();
    const token = localStorage.getItem('token');

    if (!userId || !token) {
        window.location.href = '/';
        return;
    }

    // Verify token and potentially refresh user info
    try {
        await verifyTokenApi();
        initialize(userId);
    } catch (err) {
        console.error("Session verification failed:", err);
        localStorage.removeItem('token');
        localStorage.removeItem('userId');
        window.location.href = '/';
    }
});

async function loadDashboardData(userId, showLoading = false) {
    const output2 = document.querySelector("#output2");
    if (showLoading && output2) output2.innerHTML = "Loading attendance...";

    try {
        const data = await fetchDashboardData();
        updateSemesterReminder(data);

        // We don't skip background data update anymore since saves are manual.
        // The optimistic UI logic already skips rendering sections currently being edited.

        // Start marker is kept in sync via updateStartMarkerFromUser below

        if (output2 && showLoading) output2.innerHTML = "";

        const skipSections = [];
        if (isEditingSubjects()) skipSections.push('subjects');
        if (isEditingTimetable()) skipSections.push('timetable');
        renderDashboardUI(data, skipSections);

        if (showLoading) {
            initCalendar();
        } else {
            if (typeof window.refreshCalendarUI === 'function') {
                window.refreshCalendarUI();
            }
        }
    } catch (err) {
        console.error("Dashboard load error:", err);
        if (showLoading && output2) output2.textContent = err.message || "Something went wrong";
    }
}

function isEditingSubjects() {
    const list = document.getElementById('subjects-list');
    if (!list) return false;
    return list.contains(document.activeElement);
}

function isEditingTimetable() {
    return document.body.classList.contains('timetable-editing');
}

function renderDashboardUI(data, skipSections = []) {
    // Keep latest dashboard data in memory for calendar/profile optimistic updates
    window.latestDashboardData = data;

    // Always update the main dashboard view
    displaySubjects(data.subjects);
    displayOverall(data.overall);
    checkAndDisplayPendingWarning();

    // Only update edit forms if not explicitly skipped (to avoid focus loss)
    if (!skipSections.includes('subjects')) {
        populateEditSubjects(data.subjects);
    }

    if (!skipSections.includes('timetable')) {
        setAvailableSubjects(data.subjects);
        initTimetable(data.timetable);
        if (typeof window.renderDayAttendance === 'function') {
            window.renderDayAttendance();
        }
    }

    // Sync start marker from DB user profile to calendar module
    if (data.user && typeof window.updateStartMarkerFromUser === 'function') {
        window.updateStartMarkerFromUser(data.user);
    }

    // Update User Info
    if (data.user) {
        document.querySelectorAll('.profile-name').forEach(el => el.textContent = data.user.name);
        const profileNameInput = document.getElementById('profile-name-input');
        if (profileNameInput && !skipSections.includes('profile')) {
            profileNameInput.value = data.user.name;
            window.cachedProfileName = data.user.name;
        }
        const profileIdDisplay = document.getElementById('profile-id-display');
        if (profileIdDisplay) profileIdDisplay.textContent = data.user.id;

        const profileEmailDisplay = document.getElementById('profile-email-display');
        if (profileEmailDisplay && data.user.email) profileEmailDisplay.textContent = data.user.email;
    }
}

function displaySubjects(subjects = []) {
    const output = document.getElementById('output2');
    if (!subjects.length) {
        output.innerHTML = `
            <div class="section-container empty-state">
                <h3>Start with your first subject</h3>
                <p>Add your subjects, then build a timetable to start tracking attendance.</p>
                <button class="primary-btn" data-go="subjects">Set up subjects</button>
            </div>`;
        return;
    }
    output.innerHTML = `
        <section class="section-container breakdown">
            <div class="card-heading-row">
                <h3>Attendance by subject</h3>
                <button class="link-text" data-go="subjects">Edit subjects</button>
            </div>
            <div class="subject-row column-headings">
                <span>Subject</span><span>Attended</span><span>Attendance</span><span>75% target</span>
            </div>
        </section>`;

    const list = output.querySelector('.breakdown');
    for (const subject of subjects) {
        const total = Number(subject.total_classes) || 0;
        const attended = Number(subject.attended_classes) || 0;
        const { percentage, classesNeeded, bunkAvailable } = attendanceStats(attended, total);
        const count = classesNeeded || bunkAvailable;
        const classes = count === 1 ? 'class' : 'classes';
        let forecast = 'No classes yet';
        if (classesNeeded) forecast = `Attend ${count} more ${classes}`;
        else if (total) forecast = `Can miss ${count} ${classes}`;

        const row = document.createElement('div');
        row.className = 'subject-row';
        row.innerHTML = `
            <strong class="subject-name"></strong>
            <span class="subject-count">${attended} / ${total}</span>
            <div class="progress">
                <progress max="100" value="${percentage}" aria-label="Attendance"></progress>
                ${total ? percentage + '%' : '—'}
            </div>
            <span class="forecast">${forecast}</span>`;
        row.querySelector('.subject-name').textContent = subject.subject_name;
        if (total) row.classList.add(classesNeeded ? 'below' : 'on-track');
        list.appendChild(row);
    }
}

function displayOverall(overall) {
    if (!overall) return;
    const total = Number(overall.total_classes) || 0;
    const attended = Number(overall.attended_classes) || 0;
    const { percentage } = attendanceStats(attended, total);
    const summary = document.createElement('section');
    summary.className = 'summary';
    summary.innerHTML = `
        <div class="ring" style="--rate: ${percentage}%"><strong>${percentage}%</strong></div>
        <div>
            <h2>Overall attendance</h2>
            <p>${attended} of ${total} classes attended</p>
            <strong class="target">Target 75%</strong>
        </div>
        <img src="images/calendar.svg" alt="">`;
    document.getElementById('output2').prepend(summary);
}

// Sidebar toggle & helper handlers (migrated from inline HTML script)
document.addEventListener("DOMContentLoaded", () => {
    const sidebar = document.getElementById('sidebar');
    const openBtn = document.getElementById('openSidebarBtn');
    const closeBtn = document.getElementById('closeSidebarBtn');
    const overlay = document.getElementById('sidebarOverlay');

    function openSidebar() {
        if (sidebar && overlay) {
            sidebar.classList.add('open');
            openBtn.setAttribute('aria-expanded', 'true');
            document.querySelector('.main-content').inert = true;
            closeBtn.focus();
            overlay.classList.add('active');
        }
    }

    function closeSidebar() {
        if (sidebar && overlay) {
            const wasOpen = sidebar.classList.contains('open');
            sidebar.classList.remove('open');
            openBtn.setAttribute('aria-expanded', 'false');
            document.querySelector('.main-content').inert = false;
            if (wasOpen) openBtn.focus();
            overlay.classList.remove('active');
        }
    }

    if (openBtn) openBtn.addEventListener('click', openSidebar);
    if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
    if (overlay) overlay.addEventListener('click', closeSidebar);

    window.matchMedia('(max-width: 900px)').addEventListener('change', closeSidebar);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !document.querySelector('dialog[open]') && sidebar.classList.contains('open')) closeSidebar();
    });

    window.closeSidebar = closeSidebar;
    window.openSidebar = openSidebar;
});

function checkAndDisplayPendingWarning() {
    const output2 = document.getElementById("output2");
    if (!output2) return;

    // Remove any existing banner first
    const existing = document.querySelector('.pending-warning-banner');
    if (existing) existing.remove();

    if (typeof window.getOldestPendingDate !== 'function') return;

    const pendingInfo = window.getOldestPendingDate();
    if (!pendingInfo) return;

    // Create the banner container
    const banner = document.createElement('div');
    banner.className = 'pending-warning-banner';

    const dayName = pendingInfo.date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

    banner.innerHTML = `
        <div class="pending-warning-content">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.75"
                stroke="currentColor" class="pending-warning-icon" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round"
                    d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            <div class="pending-warning-copy">
                <strong>Pending attendance</strong>
                <span>You have unlogged attendance for <strong>${dayName}</strong>.</span>
            </div>
        </div>
        <button id="resolve-pending-btn" class="bulk-btn pending-warning-action">Log now</button>
    `;

    // Insert banner at the very top of output2
    output2.insertBefore(banner, output2.firstChild);

    // Bind event listener
    const resolveBtn = banner.querySelector('#resolve-pending-btn');
    if (resolveBtn) {
        resolveBtn.addEventListener('click', async () => {
            if (window.customConfirm) {
                const proceed = await window.customConfirm(
                    `Would you like to directly open ${dayName} to fill in your pending attendance logs?`,
                    "Pending attendance",
                    "warning"
                );
                if (proceed && typeof window.openPendingDate === 'function') {
                    window.openPendingDate(pendingInfo.dateStr);
                }
            } else if (confirm(`Open ${dayName} to log pending attendance?`)) {
                if (typeof window.openPendingDate === 'function') {
                    window.openPendingDate(pendingInfo.dateStr);
                }
            }
        });
    }
}
window.checkAndDisplayPendingWarning = checkAndDisplayPendingWarning;

async function saveAllChanges() {
    if (!isDirty()) return;

    // A saved subject may only be removed through the delete confirmation.
    const blank = [...document.querySelectorAll('.subject-name-input')].find(input =>
        input.dataset.id && !input.dataset.id.startsWith('temp_') && !input.value.trim());
    if (blank) {
        await window.customAlert('Enter a name or use the delete button to remove the subject.', 'Subject name required');
        blank.focus();
        return;
    }

    if (window.customConfirm) {
        const proceed = await window.customConfirm("Save your edits to your account?", "Save changes", "save", "Cancel", "Save changes");
        if (!proceed) return;
    } else {
        if (!confirm("Are you sure you want to save all changes?")) return;
    }

    const dirtyKeys = getDirtyKeys();
    setSyncStatus(SyncStatus.SAVING);

    const saveBtn = document.getElementById('global-save-btn');
    const saveLabel = saveBtn?.innerHTML;
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';
    }

    try {
        if (dirtyKeys.includes('subjects')) {
            const subjectsToSave = getSubjectsToSave();
            await saveSubjectsApi(subjectsToSave);
        }

        if (dirtyKeys.includes('timetable')) {
            const timetableData = getPeriodsData();
            await saveTimetableApi(timetableData);
        }

        if (dirtyKeys.includes('attendance')) {
            const pendingLogs = getPendingLogsToSave();
            await saveAttendanceLogApi(pendingLogs);
            await refreshLogsAfterSave();
        }

        clearAllDirty();

        if (window.customAlert) {
            await window.customAlert("All changes saved successfully!", "Success", "success");
        } else {
            alert("All changes saved successfully!");
        }

        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = saveLabel;
        }

        // Fetch the new fresh data from the DB to ensure UI is completely up to date
        window.refreshDashboard();

    } catch (err) {
        console.error("Failed to save changes:", err);
        setSyncStatus(SyncStatus.ERROR, true);
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = saveLabel;
        }
        if (window.customAlert) {
            window.customAlert("Failed to save changes. Please try again.", "Save Failed", "error");
        } else {
            alert("Failed to save changes. Please try again.");
        }
    }
}
window.saveAllChanges = saveAllChanges;
