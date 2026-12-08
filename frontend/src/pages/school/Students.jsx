import { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../../api.js';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Spinner, Table } from '../../components/ui.jsx';

const emptyForm = { firstName: '', lastName: '', classId: '', sectionId: '', admissionNumber: '', gender: '', guardianName: '', guardianPhone: '', email: '', phone: '' };

export default function Students() {
  const [rows, setRows] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [credentials, setCredentials] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const [studentsRes, classesRes] = await Promise.all([api.get('/school/students'), api.get('/school/classes')]);
      setRows(studentsRes.data.data); setClasses(classesRes.data.data); setError('');
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setLoading(false); }
  }

  async function loadSections(classId) {
    if (!classId) { setSections([]); return; }
    try { const { data } = await api.get(`/school/classes/${classId}`); setSections(data.data.sections || []); }
    catch { setSections([]); }
  }

  useEffect(() => { load(); }, []);
  useEffect(() => { loadSections(form.classId); setForm((f) => ({ ...f, sectionId: '' })); }, [form.classId]);

  async function handleSubmit(e) {
    e.preventDefault(); setSaving(true); setError(''); setSuccess(''); setCredentials(null);
    try {
      const payload = {
        ...form,
        classId: form.classId || null,
        sectionId: form.sectionId || null,
        admissionNumber: form.admissionNumber || null,
        gender: form.gender || null,
        guardianName: form.guardianName || null,
        guardianPhone: form.guardianPhone || null,
        email: form.email || null,
        phone: form.phone || null,
      };
      const { data } = await api.post('/school/students', payload);
      setSuccess(`Student admitted. Admission #: ${data.data.admissionNumber}`);
      setCredentials({ loginId: data.loginId, tempPassword: data.tempPassword, admissionNumber: data.data.admissionNumber });
      setForm(emptyForm); setSections([]); await load();
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setSaving(false); }
  }

  const columns = [
    { key: 'admissionNumber', label: 'Admission #' },
    { key: 'name', label: 'Name', render: (r) => `${r.firstName} ${r.lastName}` },
    { key: 'class', label: 'Class', render: (r) => r.classRoom?.name || '—' },
    { key: 'section', label: 'Section', render: (r) => r.section?.name || '—' },
    { key: 'loginId', label: 'Student Login ID', render: (r) => r.user?.loginId || '—' },
    { key: 'guardian', label: 'Guardian', render: (r) => r.guardianName || '—' },
    { key: 'status', label: 'Status' },
  ];

  return (
    <div>
      <PageHeader title="Students" subtitle="Admit students, assign class/section, and generate login credentials." />
      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-slate-800">Admit student</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && <Alert>{error}</Alert>}
            {success && <Alert type="success">{success}</Alert>}
            {credentials && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                <div className="font-medium">Student credentials (share securely)</div>
                <div>Login ID: <span className="font-mono">{credentials.loginId}</span></div>
                <div>Temporary password: <span className="font-mono">{credentials.tempPassword}</span></div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="First name"><Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></Field>
              <Field label="Last name"><Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Class">
                <Select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                  <option value="">No class</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Section">
                <Select value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })} disabled={!form.classId}>
                  <option value="">{form.classId ? 'No section' : 'Select class first'}</option>
                  {sections.map((s) => <option key={s.id} value={s.id}>Section {s.name}</option>)}
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Admission # (optional)"><Input value={form.admissionNumber} onChange={(e) => setForm({ ...form, admissionNumber: e.target.value })} placeholder="auto" /></Field>
              <Field label="Gender (optional)">
                <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="">—</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Student email (optional)"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              <Field label="Student phone (optional)"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Guardian name"><Input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} /></Field>
              <Field label="Guardian phone"><Input value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} /></Field>
            </div>
            <Button type="submit" loading={saving} className="w-full">Admit student</Button>
          </form>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">All students</h2>
            <Button variant="secondary" onClick={load} loading={loading}>Refresh</Button>
          </div>
          {loading ? <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading...</div> : <Table columns={columns} rows={rows} empty="No students yet" />}
        </Card>
      </div>
    </div>
  );
}