from pathlib import Path
# fix attendance
p=Path('frontend/src/pages/school/Attendance.jsx'); t=p.read_text(encoding='utf-8')
t=t.replace("setSuccess(Attendance saved for  students.);", "setSuccess(`Attendance saved for ${data.count} students.`);")
t=t.replace('{ key: \'student\', label: \'Student\', render: (r) => ${r.student?.displayName || \'\'} () },', "{ key: 'student', label: 'Student', render: (r) => `${r.student?.displayName || ''} (${r.student?.admissionNumber || ''})` },")
p.write_text(t,encoding='utf-8'); print('ok')
