from pathlib import Path
# fix student dashboard
p = Path('frontend/src/pages/student/Dashboard.jsx')
t = p.read_text(encoding='utf-8')
t = t.replace("      <PageHeader title=\"Student Dashboard\" subtitle={data?.student ? `${data.student.displayName} A� ${data.student.admissionNumber}` : 'Your class, subjects, attendance, and requests'} actions={<Button variant=\"secondary\" onClick={load} loading={loading}>Refresh</Button>} />",
"""      <PageHeader title="Student Dashboard" subtitle={data?.student ? `${data.student.displayName} · ${data.student.admissionNumber}` : 'Your class, subjects, attendance, and requests'} actions={<Button variant="secondary" onClick={load} loading={loading}>Refresh</Button>} />""")
t = t.replace("""            <StatCard label="Attendance" value={totalAtt ? ${present}/ : '�?"'} tone="green" />""",
"""            <StatCard label="Attendance" value={totalAtt ? `${present}/${totalAtt}` : '—'} tone="green" />""")
t = t.replace("value={data.classRoom?.name || '�?"'}", "value={data.classRoom?.name || '—'}")
t = t.replace("value={data.section?.name || '�?"'}", "value={data.section?.name || '—'}")
# any remaining garbled
t = t.replace('�?"', '—')
t = t.replace('A�', '·')
p.write_text(t, encoding='utf-8')
print('ok')
