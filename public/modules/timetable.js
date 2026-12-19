import { saveTimetableApi } from './api.js';
import { getUserId } from './utils.js';
import { markDirty } from './sync.js';


let currentDay = 'Monday';
let availableSubjects = [];
let periodsData = {
    Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [], Sunday: []
};

export function initTimetable(timetable) {
    if (!timetable) return;

    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    days.forEach(day => {
        const backendDay = day.toLowerCase();
        if (timetable[backendDay] && timetable[backendDay].length > 0) {
            periodsData[day] = timetable[backendDay];
        } else {
            // Default: 6 empty periods
            periodsData[day] = Array(6).fill(null).map(() => ({ id: null, name: '' }));
        }
    });

    switchDay(currentDay);
}

export function setAvailableSubjects(subjects) {
    availableSubjects = subjects || [];
}



export function switchDay(day) {
    currentDay = day;
    const label = document.getElementById('current-day-label');
    if (label) label.textContent = day;

    document.querySelectorAll('.day-btn').forEach(btn => {
        const selected = btn.dataset.day === day;
        btn.classList.toggle('active', selected);
        btn.setAttribute('aria-pressed', selected);
    });

    renderPeriods();
}

export function addPeriod() {
    periodsData[currentDay].push({ id: null, name: '' });
    renderPeriods();
    onTimetableChange();
}

export function renderPeriods() {
    const container = document.getElementById('daily-timetable-container');
    if (!container) return;
    container.innerHTML = '';

    periodsData[currentDay].forEach((period, index) => {
        const slot = document.createElement('div');
        slot.className = 'period-slot';
        slot.dataset.index = index;

        const content = document.createElement('button');
        content.className = 'slot-content';

        content.setAttribute('aria-label', `Period ${index + 1}, ${period.name || 'assign subject'}`);
        content.dataset.label = `Period ${index + 1}`;
        if (period.name) {
            content.textContent = period.name;
            slot.dataset.id = period.id;
            slot.classList.add('filled');
        } else {
            content.textContent = '+ Assign';
        }

        // Remove Period Button (The '×' button)
        const removeBtn = document.createElement('button');
        removeBtn.className = 'slot-action-btn remove-btn';
        removeBtn.innerHTML = '&times;';
        removeBtn.title = `Remove period ${index + 1}`;
        removeBtn.setAttribute('aria-label', removeBtn.title);
        removeBtn.onclick = (e) => {
            e.stopPropagation();
            deletePeriod(index);
        };
        slot.appendChild(removeBtn);

        content.onclick = () => showSubjectPicker(index);
        slot.appendChild(content);
        container.appendChild(slot);
    });

    renderTimetableOverview();
}

function deletePeriod(index) {
    periodsData[currentDay].splice(index, 1);
    renderPeriods();
    onTimetableChange();
}

function showSubjectPicker(index) {
    if (!availableSubjects.length) {
        window.customAlert('Add subjects in the Subjects tab before assigning periods.', 'No subjects yet');
        return;
    }

    const picker = document.createElement('dialog');
    picker.className = 'subject-picker-list';
    picker.setAttribute('aria-label', 'Select subject');
    picker.innerHTML = `<h3>Subject for period ${index + 1}</h3>`;
    for (const subject of availableSubjects) {
        const item = document.createElement('button');
        item.className = 'picker-item';
        item.textContent = subject.subject_name;
        item.onclick = () => {
            picker.close();
            assignSubjectToPeriod(index, subject.subject_id, subject.subject_name);
        };
        picker.appendChild(item);
    }

    const cancel = document.createElement('button');
    cancel.className = 'picker-item close-item';
    cancel.textContent = 'Cancel';
    cancel.onclick = () => picker.close();
    picker.appendChild(cancel);
    picker.onclick = event => {
        if (event.target === picker) picker.close();
    };
    picker.onclose = () => {
        document.body.classList.remove('timetable-editing');
        picker.remove();
    };
    document.body.classList.add('timetable-editing');
    document.body.appendChild(picker);
    picker.showModal();
}

function assignSubjectToPeriod(index, subjectId, subjectName) {
    periodsData[currentDay][index] = {
        id: subjectId,
        name: subjectName
    };
    renderPeriods();
    onTimetableChange();
}



function onTimetableChange() {
    // Optimistic UI update for dashboard rendering (no cache persistence)
    if (window.refreshDashboard) {
        const normalizedTimetable = {};
        for (const day in periodsData) {
            normalizedTimetable[day.toLowerCase()] = JSON.parse(JSON.stringify(periodsData[day]));
        }
        window.refreshDashboard({ subjects: null, overall: null, timetable: normalizedTimetable, user: null }, ['timetable']);
    }

    markDirty('timetable');
}

export function renderTimetableOverview() {
    const container = document.getElementById('timetable-overview-content');
    if (!container) return;
    container.innerHTML = '';
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    days.forEach(day => {
        const row = document.createElement('div');
        row.className = 'overview-day-row';
        const dayName = document.createElement('div');
        dayName.className = 'overview-day-name';
        dayName.textContent = day;
        const periodsDiv = document.createElement('div');
        periodsDiv.className = 'overview-periods';
        const dayPeriods = periodsData[day] || [];
        const subjectsInDay = dayPeriods.filter(p => p.name);
        if (subjectsInDay.length > 0) {
            subjectsInDay.forEach(p => {
                const item = document.createElement('span');
                item.className = 'overview-period-item';
                item.textContent = p.name;
                periodsDiv.appendChild(item);
            });
        } else {
            const empty = document.createElement('span');
            empty.className = 'overview-empty';
            empty.textContent = 'No subjects assigned';
            periodsDiv.appendChild(empty);
        }
        row.appendChild(dayName);
        row.appendChild(periodsDiv);
        container.appendChild(row);
    });
}

export function getPeriodsData() {
    return periodsData;
}
