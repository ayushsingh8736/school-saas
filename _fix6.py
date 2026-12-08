from pathlib import Path
# student dashboard
p=Path('frontend/src/pages/student/Dashboard.jsx'); t=p.read_text(encoding='utf-8')
t=t.replace("subtitle={data?.student ? ${data.student.displayName} ·  : 'Your class, subjects, attendance, and requests'}",
            "subtitle={data?.student ? `${data.student.displayName} · ${data.student.admissionNumber}` : 'Your class, subjects, attendance, and requests'}")
p.write_text(t,encoding='utf-8'); print('ok')
# teacher dashboard
p=Path('frontend/src/pages/teacher/Dashboard.jsx'); t=p.read_text(encoding='utf-8')
t=t.replace("subtitle={data?.teacher ? ${data.teacher.displayName} ·  : 'Your classes, students, and schedule'}",
            "subtitle={data?.teacher ? `${data.teacher.displayName} · ${data.teacher.employeeCode || ''}` : 'Your classes, students, and schedule'}")
# also fix any other broken template literals with same pattern
import re
# replace ${...} that lost backticks: = ${...} inside JSX attribute is hard; but our case was specific
p.write_text(t,encoding='utf-8'); print('ok')
