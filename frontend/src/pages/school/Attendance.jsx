import { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../../api.js';
import { useAuth, isSchoolAdmin } from '../../auth.jsx';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Spinner, Table, Badge } from '../../components/ui.jsx';

export default function Attendance() {
  const { user } = useAuth();
  const admin = isSchoolAdmin(user);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0,10));
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState({});
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadClasses() {
    try { const { data } = await api.get('/school/classes'); setClasses(data.data || []); } catch {}
  }
  async function loadSections(cid) {
    if (!cid) { setSections([]); return; }
    try { const { data } = await api.get(`/school/classes/${cid}`); setSections(data.data.sections || []); } catch { setSections([]); }
  }
  async function loadStudents() {
    if (!classId) { setStudents([]); return; }
    setLoading(true); setError('');
    try {
      const params = { classId };
      if (sectionId) params.sectionId = sectionId;
      const { data } = await api.get('/school/students', { params });
      const list = data.data || [];
      setStudents(list);
      const init = {}; list.forEach((s) => { init[s.id] = 'PRESENT'; }); setRecords(init);
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setLoading(false); }
  }
  async function loadHistory() {
    try {
      const params = {};
      if (classId) params.classId = classId;
      if (sectionId) params.sectionId = sectionId;
      if (date) params.date = date;
      const { data } = await api.get('/school/attendance', { params });
      setHistory(data.data || []);
      // prefill from existing
      if (data.data?.length) {
        setRecords((prev) => {
          const next = { ...prev };
          data.data.forEach((r) => { next[r.student.id] = r.status; });
          return next;
        });
      }
    } catch {}
  }

  useEffect(() => { loadClasses(); }, []);
  useEffect(() => { loadSections(classId); setSectionId(''); }, [classId]);
  useEffect(() => { if (classId) { loadStudents(); } }, [classId, sectionId]);
  useEffect(() => { if (classId) { loadHistory(); } }, [classId, sectionId, date]);

  async function save() {
    if (!classId) return;
    setSaving(true); setError(''); setSuccess('');
    try {
      const payload = { classId, sectionId: sectionId || null, date, records: Object.entries(records).map(([studentId, status]) => ({ studentId, status })) };
      const { data } = await api.post('/school/attendance', payload);
      setSuccess(`Attendance saved for ${data.count} students.`); await loadHistory();
    } catch (err) { setError(apiErrorMessage(err)); } finally { setSaving(false); }
  }

  const columns = [
    { key: 'date', label: 'Date', render: (r) => new Date(r.date).toLocaleDateString() },
    { key: 'student', label: 'Student', render: (r) => `${r.student?.displayName || ''} (${r.student?.admissionNumber || ''})` },
    { key: 'class', label: 'Class', render: (r) => r.classRoom?.name || '—' },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'PRESENT' ? 'green' : r.status === 'ABSENT' ? 'red' : r.status === 'LATE' ? 'amber' : 'blue'}>{r.status}</Badge> },
  ];

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Mark and review class attendance." />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {success && <div className="mb-4"><Alert type="success">{success}</Alert></div>}

      <Card className="mb-6">
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Class">
            <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">Select class</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Section">
            <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)} disabled={!classId}>
              <option value="">{classId ? 'All sections' : 'Select class first'}</option>
              {sections.map((s) => <option key={s.id} value={s.id}>Section {s.name}</option>)}
            </Select>
          </Field>
          <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <div className="flex items-end"><Button onClick={loadStudents} variant="secondary" className="w-full">Load students</Button></div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Mark attendance</h2>
            <Button onClick={save} loading={saving} disabled={!students.length}>Save attendance</Button>
          </div>
          {!classId ? <p className="text-sm text-slate-500">Select a class to load students.</p> :
            loading ? <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading...</div> :
            !students.length ? <p className="text-sm text-slate-500">No students found for this class/section.</p> : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50"><tr>
                  <th className="px-3 py-2 text-left font-medium text-slate-500">Student</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-500">Roll/Adm</th>
                  <th className="px-3 py-2 text-left font-medium text-slate-500">Status</th>
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s.id}>
                      <td className="px-3 py-2 text-slate-800">{s.firstName} {s.lastName}</td>
                      <td className="px-3 py-2 text-slate-500">{s.rollNumber || s.admissionNumber}</td>
                      <td className="px-3 py-2">
                        <select className="rounded-lg border border-slate-300 px-2 py-1 text-sm" value={records[s.id] || 'PRESENT'} onChange={(e) => setRecords({ ...records, [s.id]: e.target.value })}>
                          <option value="PRESENT">Present</option>
                          <option value="ABSENT">Absent</option>
                          <option value="LATE">Late</option>
                          <option value="EXCUSED">Excused</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Attendance records</h2>
            <Button variant="secondary" onClick={loadHistory}>Refresh</Button>
          </div>
          <Table columns={columns} rows={history} empty="No attendance records for this filter" />
        </Card>
      </div>
    </div>
  );
}