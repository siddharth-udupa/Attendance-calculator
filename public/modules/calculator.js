export function attendanceStats(attended, total) {
    // Each present class adds one point toward the target, each absence costs three.
    const balance = 4 * attended - 3 * total;
    return {
        percentage: total > 0 ? Number((100 * attended / total).toFixed(2)) : 0,
        classesNeeded: Math.max(0, -balance),
        bunkAvailable: Math.max(0, Math.floor(balance / 3))
    };
}

export function calculateOverall(subjects) {
    let total = 0;
    let attended = 0;
    for (const subject of subjects) {
        total += Number(subject.total_classes);
        attended += Number(subject.attended_classes);
    }
    return {
        total_classes: total,
        attended_classes: attended,
        percentage: attendanceStats(attended, total).percentage
    };
}

export function calculateNewStats(dashboard, subjectId, oldStatus, newStatus) {
    if (!dashboard || !dashboard.subjects) return dashboard;

    const subject = dashboard.subjects.find(s => Number(s.subject_id) === Number(subjectId));
    if (!subject) return dashboard;

    // 1. Remove effects of old status
    if (oldStatus === 'present') {
        subject.total_classes--;
        subject.attended_classes--;
    } else if (oldStatus === 'absent') {
        subject.total_classes--;
    }

    // 2. Add effects of new status
    if (newStatus === 'present') {
        subject.total_classes++;
        subject.attended_classes++;
    } else if (newStatus === 'absent') {
        subject.total_classes++;
    }

    const stats = attendanceStats(subject.attended_classes, subject.total_classes);
    subject.attendance_percentage = stats.percentage;
    subject.classes_needed = stats.classesNeeded;
    subject.bunk_available = stats.bunkAvailable;
    subject.status_message = stats.classesNeeded > 0
        ? `Need to attend ${stats.classesNeeded} more classes`
        : "On track!";
    dashboard.overall = calculateOverall(dashboard.subjects);
    return dashboard;
}
