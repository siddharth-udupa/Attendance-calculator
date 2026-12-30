import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/db/db.js';
import { resetSemesterService } from '../src/services/attendance.services.js';
import { initSemesterReset, reminderDays, updateSemesterReminder } from '../public/modules/semester-reset.js';

const empty = { subjects: false, timetable: false, attendance: false, startMarker: false };
const full = { subjects: true, timetable: true, attendance: true, startMarker: true };

// Exercise Drizzle's actual SQL generation and transaction handling without a database.
function captureQueries(t, conflict = false) {
    const queries = [];
    t.mock.method(db.$client, 'connect', async () => ({
        async query({ text }, params) {
            queries.push({ text, params });
            return { rows: conflict && text.includes('inner join') ? [[42]] : [] };
        },
        release() {}
    }));
    return queries;
}

test('invalid or incomplete resets never reach the database', async t => {
    const queries = captureQueries(t);
    for (const options of [undefined, {}, empty, { ...full, userId: 7 },
        { ...full, attendance: 'true' }, { ...full, timetable: false }, { ...full, attendance: false }]) {
        await assert.rejects(resetSemesterService(5, options), { status: 400 });
    }
    assert.deepEqual(queries, []);
});

test('only selected records are changed, scoped to the signed-in user', async t => {
    const queries = captureQueries(t);
    for (const options of [{ ...empty, startMarker: true }, { ...empty, attendance: true },
        { ...empty, timetable: true, attendance: true }, full]) {
        queries.length = 0;
        await resetSemesterService(5, options);
        assert.equal(queries[0].text, 'begin');
        assert.equal(queries.at(-1).text, 'commit');
        const writes = queries.filter(q => /^(delete|update)/.test(q.text));
        assert.deepEqual(writes.map(q => q.text.split('"')[1]), [
            ...(options.attendance ? ['attendance_logs', 'attendance_summary'] : []),
            ...(options.timetable ? ['timetable'] : []),
            ...(options.subjects ? ['subjects'] : []),
            ...(options.startMarker ? ['users'] : [])
        ]);
        for (const { text, params } of writes) {
            if (text.startsWith('update')) {
                assert.match(text, /set "start_marker" = \$1 where "users"."id" = \$2/);
                assert.deepEqual(params, [null, 5]);
            } else {
                assert.match(text, /where .*"user_id" = \$1/);
                assert.deepEqual(params, [5]);
            }
        }
    }
});

test('unexpected dependent records roll back the entire reset', async t => {
    const queries = captureQueries(t, true);
    await assert.rejects(resetSemesterService(5, full), { status: 409 });
    assert.equal(queries.at(-1).text, 'rollback');
});

test('reminder respects local calendar days, inactivity and snoozing', () => {
    const now = new Date(2026, 0, 8, 0, 1).getTime();
    assert.equal(reminderDays(null, 0, now), 0);
    assert.equal(reminderDays('2025-12-26', 0, now), 0);
    assert.equal(reminderDays('2025-12-25', 0, now), 14);
    assert.equal(reminderDays('2025-12-25', now + 1, now), 0);
    assert.equal(reminderDays('2025-12-25', now, now), 14);
});

test('dialog locks dependencies, restores choices and redirects after confirmation', async t => {
    const element = () => ({ dataset: {}, addEventListener(name, fn) { this[name] = fn; } });
    const ids = {};
    const inputs = Object.keys(empty).map(name => ({ ...element(), name }));
    const open = element();
    const storage = new Map();
    let sent, redirect;
    globalThis.document = {
        getElementById: id => ids[id] ??= element(),
        querySelectorAll: () => [open]
    };
    globalThis.window = { location: { replace(url) { redirect = url; } } };
    globalThis.localStorage = { getItem: key => storage.get(key), setItem: (k, v) => storage.set(k, v) };
    t.after(() => {
        delete globalThis.document;
        delete globalThis.window;
        delete globalThis.localStorage;
    });
    t.mock.method(globalThis, 'fetch', async (url, request) => {
        assert.equal(url, '/attendance/reset');
        sent = JSON.parse(request.body);
        return { ok: true };
    });
    ids['semester-reset'] = { ...element(), querySelectorAll: () => inputs, showModal() {} };
    initSemesterReset();
    const data = { user: { id: 5 }, lastAttendanceDate: '2020-01-01' };
    updateSemesterReminder(data);
    ids['snooze-reset'].click();
    updateSemesterReminder(data);
    assert.equal(ids['semester-reminder'].hidden, true);
    updateSemesterReminder({ ...data, user: { id: 6 } });
    assert.equal(ids['semester-reminder'].hidden, false);
    open.click();
    assert.equal(ids['confirm-reset'].disabled, true);
    const [subjects, timetable, attendance] = inputs;
    attendance.checked = true;
    attendance.change();
    subjects.checked = true;
    subjects.change();
    assert.ok(timetable.disabled && timetable.checked && attendance.disabled && attendance.checked);
    subjects.checked = false;
    subjects.change();
    assert.ok(!timetable.disabled && !timetable.checked && !attendance.disabled && attendance.checked);
    assert.equal(sent, undefined);
    await ids['confirm-reset'].click();
    assert.deepEqual(sent, { ...empty, attendance: true });
    assert.equal(redirect, '/dashboard.html');
});
