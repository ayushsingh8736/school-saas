from pathlib import Path
import re
# Fix common broken patterns from powershell backtick mangling: setSuccess(`...`) became setSuccess(... ) or setSuccess(...)
# Also <div className={`...`}> became <div className={...}>
p=Path('frontend/src/pages/school/Students.jsx'); t=p.read_text(encoding='utf-8')
t=t.replace("setSuccess(Student admitted. Admission #: );", "setSuccess(`Student admitted. Admission #: ${data.data.admissionNumber}`);")
p.write_text(t,encoding='utf-8'); print('ok')
