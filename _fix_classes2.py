from pathlib import Path
p = Path('frontend/src/pages/school/Classes.jsx')
t = p.read_text(encoding='utf-8')
old = "                          <div className=\"text-xs text-slate-500\">{a.section?.name ? Section  : 'All sections'}</div>"
new = "                          <div className=\"text-xs text-slate-500\">{a.section?.name ? `Section ${a.section.name}` : 'All sections'}</div>"
assert old in t, 'not found'
p.write_text(t.replace(old,new), encoding='utf-8')
print('ok')
