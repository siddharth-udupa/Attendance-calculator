// Keep the browser's locked checkboxes and the API's validation in sync.
export function requiredOptions({ subjects, timetable }) {
    return { timetable: subjects, attendance: subjects || timetable };
}

export function validReset(options) {
    const keys = ['subjects', 'timetable', 'attendance', 'startMarker'];
    return options != null && Object.keys(options).length === keys.length &&
        keys.every(key => typeof options[key] === 'boolean') &&
        keys.some(key => options[key]) &&
        Object.entries(requiredOptions(options)).every(([key, required]) => !required || options[key]);
}
