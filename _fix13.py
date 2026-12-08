from pathlib import Path
p=Path('frontend/src/pages/school/Dashboard.jsx'); t=p.read_text(encoding='utf-8')
t=t.replace("{fmtDay(e.startAt)}{e.location ?  A�  : ''}", "{fmtDay(e.startAt)}{e.location ? ` · ${e.location}` : ''}")
t=t.replace("{fmtDate(a.at)}{a.meta ?  A�  : ''}", "{fmtDate(a.at)}{a.meta ? ` · ${a.meta}` : ''}")
# also fix any remaining A� sequences
t=t.replace('A�', '·')
p.write_text(t,encoding='utf-8'); print('ok')
