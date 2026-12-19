import test from 'node:test';
import assert from 'node:assert/strict';
import { attendanceStats, calculateNewStats } from '../public/modules/calculator.js';

test('an optimistic absence at 41/55 requires one more class', () => {
    const dashboard = { subjects: [
        { subject_id: 1, attended_classes: '41', total_classes: '54' },
        { subject_id: 2, attended_classes: '1', total_classes: '1' }
    ] };
    calculateNewStats(dashboard, 1, null, 'absent');
    const subject = dashboard.subjects[0];
    assert.equal(subject.attendance_percentage, 74.55);
    assert.equal(subject.classes_needed, 1);
    assert.equal(subject.bunk_available, 0);
    assert.deepEqual(dashboard.overall, { attended_classes: 42, total_classes: 56, percentage: 75 });
    calculateNewStats(dashboard, 1, null, 'present');
    assert.equal(subject.classes_needed, 0);
    assert.equal(subject.attendance_percentage, 75);
    assert.equal(subject.bunk_available, 0);
});

test('eligibility uses exact counts even when the display rounds to 75%', () => {
    assert.deepEqual(attendanceStats(3752, 5003), {
        percentage: 75, classesNeeded: 1, bunkAvailable: 0
    });
    assert.equal(attendanceStats(3, 3).bunkAvailable, 1);
});

test('subject edits retain history by ID and update totals after deletion', async t => {
    const inputs = [];
    globalThis.window = {
        addEventListener() {},
        latestDashboardData: { subjects: [
            { subject_id: 1, subject_name: 'Math', attended_classes: '3', total_classes: '4' },
            { subject_id: 2, subject_name: 'Art', attended_classes: '1', total_classes: '2' }
        ] },
        refreshDashboard(data) { this.latestDashboardData = data; }
    };
    globalThis.document = {
        getElementById: id => id === 'subjects-list' ? { children: inputs, appendChild() {} } : null,
        querySelectorAll: () => inputs,
        createElement() {
            const input = { addEventListener(event, handler) { this[event] = handler; } };
            inputs.push(input);
            return { querySelector: () => input };
        }
    };
    t.after(() => {
        delete globalThis.document;
        delete globalThis.window;
    });
    const { addSubjectInput } = await import('../public/modules/subjects.js');
    function addRow(id, value) {
        addSubjectInput(value, id);
        return Object.assign(inputs.at(-1), {
            value, getAttribute: () => id, setAttribute: (_, newId) => { id = newId; }
        });
    }
    const math = addRow('1', '');
    addRow('2', 'Art');
    math.input();
    math.value = 'Algebra';
    math.input();
    assert.equal(window.latestDashboardData.subjects[0].subject_name, 'Algebra');
    assert.equal(window.latestDashboardData.subjects[1].attended_classes, '1');
    inputs.pop();
    addRow('', 'Art').input();
    const { subjects, overall } = window.latestDashboardData;
    assert.equal(subjects[0].attended_classes, '3');
    assert.equal(subjects[1].total_classes, 0);
    assert.deepEqual(overall, { attended_classes: 3, total_classes: 4, percentage: 75 });
});
