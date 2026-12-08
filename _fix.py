from pathlib import Path
fixes = {
"frontend/src/pages/student/Dashboard.jsx": [
    ("{ key: 'subject', label: 'Subject', render: (r) => ${r.subject?.name || '—'} () },",
     "{ key: 'subject', label: 'Subject', render: (r) => `${r.subject?.name || '—'} (${r.subject?.code || ''})` },"),
    ("{ key: 'time', label: 'Time', render: (r) => ${r.startTime}- },",
     "{ key: 'time', label: 'Time', render: (r) => `${r.startTime}-${r.endTime}` },"),
],
"frontend/src/pages/teacher/Dashboard.jsx": [
    ("{ key: 'time', label: 'Time', render: (r) => ${r.startTime} -  },",
     "{ key: 'time', label: 'Time', render: (r) => `${r.startTime} - ${r.endTime}` },"),
    ("{ key: 'dates', label: 'Dates', render: (r) => ${new Date(r.startDate).toLocaleDateString()} -  },",
     "{ key: 'dates', label: 'Dates', render: (r) => `${new Date(r.startDate).toLocaleDateString()} - ${new Date(r.endDate).toLocaleDateString()}` },"),
],
"frontend/src/pages/school/Timetable.jsx": [
    ("{ key: 'time', label: 'Time', render: (r) => ${r.startTime} -  },",
     "{ key: 'time', label: 'Time', render: (r) => `${r.startTime} - ${r.endTime}` },"),
],
"frontend/src/pages/school/Attendance.jsx": [
    ("{ key: 'student', label: 'Student', render: (r) => ${r.student?.displayName || ''} () },",
     "{ key: 'student', label: 'Student', render: (r) => `${r.student?.displayName || ''} (${r.student?.admissionNumber || ''})` },"),
],
"frontend/src/pages/school/Leaves.jsx": [
    ("{ key: 'dates', label: 'Dates', render: (r) => ${fmt(r.startDate)} -  },",
     "{ key: 'dates', label: 'Dates', render: (r) => `${fmt(r.startDate)} - ${fmt(r.endDate)}` },"),
],
"frontend/src/pages/school/Students.jsx": [
    ("{ key: 'name', label: 'Name', render: (r) => ${r.firstName}  },",
     "{ key: 'name', label: 'Name', render: (r) => `${r.firstName} ${r.lastName}` },"),
],
}
for path, reps in fixes.items():
    p=Path(path)
    t=p.read_text(encoding='utf-8')
    for old,new in reps:
        if old not in t:
            print('MISS', path, repr(old[:40]))
            continue
        t=t.replace(old,new)
    p.write_text(t,encoding='utf-8')
    print('fixed',path)
