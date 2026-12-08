import { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '../../api.js';
import { useAuth, isSchoolAdmin } from '../../auth.jsx';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Spinner, Table } from '../../components/ui.jsx';

const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const empty = { classId:'', sectionId:'', subjectId:'', teacherId:'', dayOfWeek:'1', startTime:'09:00', endTime:'09:45', room:'' };

export default function Timetable() {
  const { user } = useAuth();
  const admin = isSchoolAdmin(user);
  const [rows, setRows] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [filters, setFilters] = useState({ classId:'', sectionId:'' });
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadRefs() {
    if (!admin) return;
    try {
      const [cRes, sRes, tRes] = await Promise.all([api.get('/school/classes'), api.get('/school/subjects'), api.get('/school/teachers')]);
      setClasses(cRes.data.data || []);
      setSubjects(sRes.data.data || []);
      setTeachers(tRes.data.data || []);
    } catch (err) { /* ignore */ }
  }
  async function load() {
    setLoading(true);
    try {
      const params = {};
      if (filters.classId) params.classId = filters.classId;
      if (filters.sectionId) params.sectionId = filters.sectionId;
      const { data } = await api.get('/school/timetable', { params });
      setRows(data.data || []); setError('');
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setLoading(false); }
  }
  async function loadSections(classId, setter) {
    if (!classId) { setter([]); return; }
    try { const { data } = await api.get(`/school/classes/${classId}`); setter(data.data.sections || []); } catch { setter([]); }
  }

  useEffect(() => { loadRefs(); }, []);
  useEffect(() => { load(); }, [filters.classId, filters.sectionId]);
  useEffect(() => { loadSections(form.classId, setSections); }, [form.classId]);
  useEffect(() => { loadSections(filters.classId, (s) => { /* filter sections handled separately */ }); }, [filters.classId]);

  async function create(e) {
    e.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      await api.post('/school/timetable', { ...form, sectionId: form.sectionId || null, teacherId: form.teacherId || null, dayOfWeek: Number(form.dayOfWeek) });
      setSuccess('Timetable slot created.'); setForm((f) => ({ ...empty, classId: f.classId, sectionId: f.sectionId })); await load();
    } catch (err) { setError(apiErrorMessage(err)); } finally { setSaving(false); }
  }
  async function remove(id) {
    if (!confirm('Delete this slot?')) return;
    try { await api.delete(`/school/timetable/${id}`); await load(); } catch (err) { setError(apiErrorMessage(err)); }
  }

  const columns = [
    { key: 'day', label: 'Day', render: (r) => r.dayName || days[r.dayOfWeek] },
    { key: 'time', label: 'Time', render: (r) => `${r.startTime} - ${r.endTime}` },
    { key: 'class', label: 'Class', render: (r) => r.classRoom?.name || '—' },
    { key: 'section', label: 'Section', render: (r) => r.section?.name || 'All' },
    { key: 'subject', label: 'Subject', render: (r) => r.subject?.name || '—' },
    { key: 'teacher', label: 'Teacher', render: (r) => r.teacher?.displayName || '—' },
    { key: 'room', label: 'Room', render: (r) => r.room || '—' },
    ...(admin ? [{ key: 'actions', label: 'Actions', render: (r) => <Button variant="danger" onClick={() => remove(r.id)}>Delete</Button> }] : []),
  ];

  const filterSections = useMemo(() => sections, [sections]);

  return (
    <div>
      <PageHeader title="Timetable" subtitle={admin ? 'Create and manage class timetable slots.' : 'View your timetable.'} />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {success && <div className="mb-4"><Alert type="success">{success}</Alert></div>}

      <div className={`grid gap-6 ${admin ? 'lg:grid-cols-[380px_1fr]' : ''}`}>
        {admin && (
          <Card>
            <h2 className="mb-4 text-sm font-semibold text-slate-800">Add timetable slot</h2>
            <form onSubmit={create} className="space-y-3">
              <Field label="Class">
                <Select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value, sectionId: '' })} required>
                  <option value="">Select class</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Section (optional)">
                <Select value={form.sectionId} onChange={(e) => setForm({ ...form, sectionId: e.target.value })}>
                  <option value="">All sections</option>
                  {sections.map((s) => <option key={s.id} value={s.id}>Section {s.name}</option>)}
                </Select>
              </Field>
              <Field label="Subject">
                <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} required>
                  <option value="">Select subject</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </Select>
              </Field>
              <Field label="Teacher (optional)">
                <Select value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                  <option value="">Select teacher</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.firstName} {t.lastName}</option>)}
                </Select>
              </Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Day">
                  <Select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
                    {days.map((d, i) => <option key={i} value={i}>{d.slice(0,3)}</option>)}
                  </Select>
                </Field>
                <Field label="Start"><Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required /></Field>
                <Field label="End"><Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} required /></Field>
              </div>
              <Field label="Room (optional)"><Input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="Room 101" /></Field>
              <Button type="submit" loading={saving} className="w-full">Add slot</Button>
            </form>
          </Card>
        )}

        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-800">Schedule</h2>
            <div className="flex flex-wrap items-center gap-2">
              {admin && (
                <select className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm" value={filters.classId} onChange={(e) => setFilters({ classId: e.target.value, sectionId: '' })}>
                  <option value="">All classes</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              )}
              <Button variant="secondary" onClick={load} loading={loading}>Refresh</Button>
            </div>
          </div>
          {loading ? <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading...</div> : <Table columns={columns} rows={rows} empty="No timetable slots found" />}
        </Card>
      </div>
    </div>
  );
}