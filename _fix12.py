from pathlib import Path
# Classes.jsx
p=Path('frontend/src/pages/school/Classes.jsx'); t=p.read_text(encoding='utf-8')
t=t.replace('setSuccess(Class "" created.);', 'setSuccess(`Class "${form.name}" created.`);')
p.write_text(t,encoding='utf-8'); print('ok')
# Leaves.jsx
p=Path('frontend/src/pages/school/Leaves.jsx'); t=p.read_text(encoding='utf-8')
t=t.replace("<div className={grid gap-6 }>", "<div className={`grid gap-6 ${admin ? '' : 'lg:grid-cols-[380px_1fr]'}`}>")
p.write_text(t,encoding='utf-8'); print('ok')
# Timetable.jsx
p=Path('frontend/src/pages/school/Timetable.jsx'); t=p.read_text(encoding='utf-8')
t=t.replace("<div className={grid gap-6 }>", "<div className={`grid gap-6 ${admin ? 'lg:grid-cols-[380px_1fr]' : ''}`}>")
p.write_text(t,encoding='utf-8'); print('ok')
