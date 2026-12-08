from pathlib import Path
p = Path('frontend/src/pages/school/Classes.jsx')
t = p.read_text(encoding='utf-8')
old = "                          <div className=\"text-xs text-slate-500\">{s.classTeacher?.displayName ? Class teacher:  : 'No class teacher'}</div>"
new = """                          <div className="text-xs text-slate-500">
                            {s.classTeacher?.displayName ? `Class teacher: ${s.classTeacher.displayName}` : 'No Class Teacher'}
                          </div>"""
assert old in t, 'not found'
p.write_text(t.replace(old,new), encoding='utf-8')
print('ok')
