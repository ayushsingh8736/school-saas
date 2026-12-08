from pathlib import Path
p=Path('frontend/src/pages/school/Calendar.jsx'); t=p.read_text(encoding='utf-8')
t=t.replace("<div className={grid gap-6 }>", "<div className={`grid gap-6 ${admin ? 'lg:grid-cols-[380px_1fr]' : ''}`}>")
p.write_text(t,encoding='utf-8'); print('ok')
