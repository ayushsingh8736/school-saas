from pathlib import Path
p = Path('frontend/src/pages/school/Timetable.jsx')
t = p.read_text(encoding='utf-8')
old = """  async function loadRefs() {
    try {
      const reqs = [api.get('/school/classes'), api.get('/school/subjects')];
      if (admin) reqs.push(api.get('/school/teachers'));
      const [cRes, sRes, tRes] = await Promise.all(reqs);
      setClasses(cRes.data.data || []);
      setSubjects(sRes.data.data || []);
      if (tRes) setTeachers(tRes.data.data || []);
    } catch (err) { /* non-fatal for student/teacher */ }
  }"""
new = """  async function loadRefs() {
    if (!admin) return;
    try {
      const [cRes, sRes, tRes] = await Promise.all([api.get('/school/classes'), api.get('/school/subjects'), api.get('/school/teachers')]);
      setClasses(cRes.data.data || []);
      setSubjects(sRes.data.data || []);
      setTeachers(tRes.data.data || []);
    } catch (err) { /* ignore */ }
  }"""
if old not in t:
    print('NOT FOUND')
else:
    p.write_text(t.replace(old,new), encoding='utf-8')
    print('ok')
