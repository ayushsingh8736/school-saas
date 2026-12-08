from pathlib import Path
p = Path('frontend/src/components/Layout.jsx')
t = p.read_text(encoding='utf-8')
# fix the escaped backtick issue from powershell write
t = t.replace("\\`block rounded-lg px-3 py-2 text-sm font-medium transition \\${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}\\`",
              "`block rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`")
t = t.replace("\\`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium \\${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600'}\\`",
              "`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600'}`")
t = t.replace("\\`\\${user.school.name} · \\`", "`${user.school.name} · `")
# also catch any literal \` sequences
t = t.replace('\\`', '`')
p.write_text(t, encoding='utf-8')
print('ok', '\\`' in p.read_text(encoding='utf-8'))
