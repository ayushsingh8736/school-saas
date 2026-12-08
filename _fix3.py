from pathlib import Path
p = Path('frontend/src/pages/school/Timetable.jsx')
t = p.read_text(encoding='utf-8')
old = "try { const { data } = await api.get(/school/classes/); setter(data.data.sections || []); } catch { setter([]); }"
new = "try { const { data } = await api.get(`/school/classes/${classId}`); setter(data.data.sections || []); } catch { setter([]); }"
if old not in t:
    print('NOT FOUND')
    # debug
    import re
    idx=t.find("api.get(/school/classes/)")
    print('idx',idx)
else:
    p.write_text(t.replace(old,new), encoding='utf-8')
    print('ok')
