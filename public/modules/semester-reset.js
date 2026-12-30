import { resetSemesterApi } from './api.js';
import { requiredOptions, validReset } from './reset-options.js';
import { formatDate } from './utils.js';

const DAY = 86400000;
const INACTIVE_DAYS = 14;
const SNOOZE_DAYS = 3;

export function reminderDays(lastDate, snoozedUntil, now = Date.now()) {
    if (!lastDate || now < snoozedUntil) return 0;
    // Compare calendar dates, independent of daylight saving and time of day.
    const days = (Date.parse(formatDate(new Date(now))) - Date.parse(lastDate)) / DAY;
    return days >= INACTIVE_DAYS ? days : 0;
}

function snoozeReminder() {
    const banner = document.getElementById('semester-reminder');
    banner.hidden = true;
    try {
        if (banner.dataset.key) localStorage.setItem(banner.dataset.key, String(Date.now() + SNOOZE_DAYS * DAY));
    } catch {
        // Storage may be unavailable. The banner stays hidden for this visit.
    }
}

export function updateSemesterReminder({ user, lastAttendanceDate }) {
    const banner = document.getElementById('semester-reminder');
    if (!user) {
        banner.hidden = true;
        return;
    }
    banner.dataset.key = 'semester-reminder:' + user.id;
    let until = 0;
    try {
        until = Number(localStorage.getItem(banner.dataset.key));
    } catch {
        // A storage failure must not block dashboard rendering.
    }
    const days = reminderDays(lastAttendanceDate, until);
    banner.hidden = !days;
    document.getElementById('inactive-days').textContent = days;
}

export function initSemesterReset() {
    const dialog = document.getElementById('semester-reset');
    const inputs = [...dialog.querySelectorAll('input')];
    const cancel = document.getElementById('cancel-reset');
    const confirm = document.getElementById('confirm-reset');
    const error = document.getElementById('reset-error');
    let selected = {};
    let saving = false;

    function options() {
        return Object.fromEntries(inputs.map(input => [input.name, input.checked]));
    }

    function render() {
        // Preserve explicit choices when a parent is checked and then unchecked.
        const required = requiredOptions(selected);
        for (const input of inputs) {
            input.checked = Boolean(selected[input.name] || required[input.name]);
            input.disabled = saving || Boolean(required[input.name]);
        }
        cancel.disabled = saving;
        confirm.disabled = saving || !validReset(options());
        confirm.textContent = saving ? 'Deleting…' : 'Delete selected';
    }

    for (const button of document.querySelectorAll('[data-reset]')) {
        button.addEventListener('click', () => {
            selected = {};
            error.textContent = '';
            render();
            dialog.showModal();
        });
    }
    for (const input of inputs) {
        input.addEventListener('change', () => {
            selected[input.name] = input.checked;
            render();
        });
    }
    document.getElementById('snooze-reset').addEventListener('click', snoozeReminder);
    cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('cancel', event => {
        if (saving) event.preventDefault();
    });
    confirm.addEventListener('click', async () => {
        const selection = options();
        if (saving || !validReset(selection)) return;
        saving = true;
        render();
        error.textContent = '';
        try {
            await resetSemesterApi(selection);
        } catch (err) {
            saving = false;
            render();
            error.textContent = err.message;
            return;
        }
        snoozeReminder();
        window.location.replace('/dashboard.html');
    });
}
