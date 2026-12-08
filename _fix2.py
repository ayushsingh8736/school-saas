from pathlib import Path
p = Path('frontend/src/pages/school/Dashboard.jsx')
t = p.read_text(encoding='utf-8')
t = t.replace("subtitle={data ? School code  · status  : 'Live school dashboard'}",
              "subtitle={data ? `School code ${data.school.code} · status ${data.school.status}` : 'Live school dashboard'}")
p.write_text(t,encoding='utf-8')
print('ok')
