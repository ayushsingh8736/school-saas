import { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../../api.js';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Spinner, Table, Badge } from '../../components/ui.jsx';

const emptyForm = { name: '', code: '', departmentId: '' };
const sectionForm = { name: '', capacity: '', classTeacherId: '' };
const subjectForm = { name: '', code: '', isElective: false };
const allocForm = { teacherId: '', subjectId: '', sectionId: '' };

export default function Classes() {
  const [rows, setRows] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [manageId, setManageId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [secForm, setSecForm] = useState(sectionForm);
  const [subForm, setSubForm] = useState(subjectForm);
  const [alForm, setAlForm] = useState(allocForm);

  async function load() {
    setLoading(true);
    try {
      const [classesRes, deptRes] = await Promise.all([api.get('/school/classes'), api.get('/school/departments')]);
      setRows(classesRes.data.data); setDepartments(deptRes.data.data); setError('');
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setLoading(false); }
  }
  async function loadDetail(id) {
    setDetailLoading(true);
    try { const { data } = await api.get(`/school/classes/${id}`); setDetail(data.data); }
    catch (err) { setError(apiErrorMessage(err)); }
    finally { setDetailLoading(false); }
  }
  useEffect(() => { load(); }, []);
  useEffect(() => { if (manageId) loadDetail(manageId); else setDetail(null); }, [manageId]);

  async function handleSubmit(e) {
    e.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      await api.post('/school/classes', { ...form, departmentId: form.departmentId || null });
      setSuccess(`Class "${form.name}" created.`); setForm(emptyForm); await load();
    } catch (err) { setError(apiErrorMessage(err)); } finally { setSaving(false); }
  }

  async function addSection(e) {
    e.preventDefault(); setError(''); setSuccess('');
    try {
      await api.post(`/school/classes/${manageId}/sections`, { name: secForm.name, capacity: secForm.capacity || null, classTeacherId: secForm.classTeacherId || null });
      setSecForm(sectionForm); setSuccess('Section saved.'); await load(); await loadDetail(manageId);
    } catch (err) { setError(apiErrorMessage(err)); }
  }
  async function removeSection(sectionId) {
    if (!confirm('Delete this section?')) return;
    try { await api.delete(`/school/classes/${manageId}/sections/${sectionId}`); await load(); await loadDetail(manageId); }
    catch (err) { setError(apiErrorMessage(err)); }
  }
  async function addSubject(e) {
    e.preventDefault(); setError(''); setSuccess('');
    try {
      await api.post(`/school/classes/${manageId}/subjects`, { name: subForm.name, code: subForm.code, isElective: !!subForm.isElective });
      setSubForm(subjectForm); setSuccess('Subject saved.'); await loadDetail(manageId);
    } catch (err) { setError(apiErrorMessage(err)); }
  }
  async function addAllocation(e) {
    e.preventDefault(); setError(''); setSuccess('');
    try {
      await api.post(`/school/classes/${manageId}/allocations`, { teacherId: alForm.teacherId, subjectId: alForm.subjectId, sectionId: alForm.sectionId || null });
      setAlForm(allocForm); setSuccess('Teacher assigned.'); await loadDetail(manageId);
    } catch (err) { setError(apiErrorMessage(err)); }
  }
  async function removeAllocation(id) {
    if (!confirm('Remove this assignment?')) return;
    try { await api.delete(`/school/classes/${manageId}/allocations/${id}`); await loadDetail(manageId); }
    catch (err) { setError(apiErrorMessage(err)); }
  }

  const columns = [
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Class' },
    { key: 'department', label: 'Department', render: (r) => r.department?.name || '—' },
    { key: 'sections', label: 'Sections', render: (r) => r._count?.sections ?? 0 },
    { key: 'students', label: 'Students', render: (r) => r._count?.students ?? 0 },
    { key: 'actions', label: 'Actions', render: (r) => <Button variant="secondary" onClick={() => setManageId(r.id)}>Manage</Button> },
  ];

  return (
    <div>
      <PageHeader title="Classes" subtitle="Create classes, sections, subjects, and teacher assignments." />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-slate-800">Add class</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && !manageId && <Alert>{error}</Alert>}
            {success && !manageId && <Alert type="success">{success}</Alert>}
            <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Class 5" required /></Field>
            <Field label="Code"><Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="C5" required /></Field>
            <Field label="Department (optional)">
              <Select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                <option value="">No department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <Button type="submit" loading={saving} className="w-full">Create class</Button>
          </form>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">All classes</h2>
            <Button variant="secondary" onClick={load} loading={loading}>Refresh</Button>
          </div>
          {loading ? <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading...</div> : <Table columns={columns} rows={rows} empty="No classes yet" />}
        </Card>
      </div>

      {manageId && (
        <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
          <div className="my-6 w-full max-w-6xl rounded-xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Manage class: {detail?.name || '...'}</h2>
                <p className="text-sm text-slate-500">Sections, subjects, and teacher assignments for this class.</p>
              </div>
              <Button variant="secondary" onClick={() => { setManageId(null); setDetail(null); setError(''); setSuccess(''); }}>Close</Button>
            </div>
            {error && <div className="mb-3"><Alert>{error}</Alert></div>}
            {success && <div className="mb-3"><Alert type="success">{success}</Alert></div>}
            {detailLoading || !detail ? <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading class...</div> : (
              <div className="grid gap-5 xl:grid-cols-3">
                <Card>
                  <h3 className="mb-3 text-sm font-semibold text-slate-800">Sections</h3>
                  <form onSubmit={addSection} className="mb-4 space-y-2">
                    <Field label="Section name"><Input value={secForm.name} onChange={(e) => setSecForm({ ...secForm, name: e.target.value })} placeholder="A" required /></Field>
                    <Field label="Capacity (optional)"><Input type="number" value={secForm.capacity} onChange={(e) => setSecForm({ ...secForm, capacity: e.target.value })} /></Field>
                    <Field label="Class teacher (optional)">
                      <Select value={secForm.classTeacherId} onChange={(e) => setSecForm({ ...secForm, classTeacherId: e.target.value })}>
                        <option value="">No class teacher</option>
                        {(detail.teachers || []).map((t) => <option key={t.id} value={t.id}>{t.displayName} ({t.employeeCode})</option>)}
                      </Select>
                    </Field>
                    <Button type="submit" className="w-full">Add section</Button>
                  </form>
                  <div className="space-y-2">
                    {(detail.sections || []).length ? detail.sections.map((s) => (
                      <div key={s.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                        <div>
                          <div className="text-sm font-medium text-slate-800">Section {s.name}</div>
                          <div className="text-xs text-slate-500">
                            {s.classTeacher?.displayName ? `Class teacher: ${s.classTeacher.displayName}` : 'No Class Teacher'}
                          </div>
                        </div>
                        <Button variant="danger" onClick={() => removeSection(s.id)}>Delete</Button>
                      </div>
                    )) : <p className="text-sm text-slate-500">No sections yet.</p>}
                  </div>
                </Card>

                <Card>
                  <h3 className="mb-3 text-sm font-semibold text-slate-800">Subjects</h3>
                  <form onSubmit={addSubject} className="mb-4 space-y-2">
                    <Field label="Subject name"><Input value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} placeholder="Mathematics" required /></Field>
                    <Field label="Code"><Input value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} placeholder="MATH" required /></Field>
                    <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={subForm.isElective} onChange={(e) => setSubForm({ ...subForm, isElective: e.target.checked })} /> Elective</label>
                    <Button type="submit" className="w-full">Add / update subject</Button>
                  </form>
                  <div className="flex flex-wrap gap-2">
                    {(detail.subjects || []).map((s) => <Badge key={s.id} tone={s.isElective ? 'amber' : 'blue'}>{s.name} ({s.code})</Badge>)}
                    {!detail.subjects?.length && <p className="text-sm text-slate-500">No subjects yet.</p>}
                  </div>
                </Card>

                <Card>
                  <h3 className="mb-3 text-sm font-semibold text-slate-800">Assign teachers</h3>
                  <form onSubmit={addAllocation} className="mb-4 space-y-2">
                    <Field label="Subject">
                      <Select value={alForm.subjectId} onChange={(e) => setAlForm({ ...alForm, subjectId: e.target.value })} required>
                        <option value="">Select subject</option>
                        {(detail.subjects || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </Select>
                    </Field>
                    <Field label="Teacher">
                      <Select value={alForm.teacherId} onChange={(e) => setAlForm({ ...alForm, teacherId: e.target.value })} required>
                        <option value="">Select teacher</option>
                        {(detail.teachers || []).map((t) => <option key={t.id} value={t.id}>{t.displayName}</option>)}
                      </Select>
                    </Field>
                    <Field label="Section (optional)">
                      <Select value={alForm.sectionId} onChange={(e) => setAlForm({ ...alForm, sectionId: e.target.value })}>
                        <option value="">All sections</option>
                        {(detail.sections || []).map((s) => <option key={s.id} value={s.id}>Section {s.name}</option>)}
                      </Select>
                    </Field>
                    <Button type="submit" className="w-full">Assign teacher</Button>
                  </form>
                  <div className="space-y-2">
                    {(detail.allocations || []).length ? detail.allocations.map((a) => (
                      <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                        <div>
                          <div className="text-sm font-medium text-slate-800">{a.subject?.name} - {a.teacher?.displayName}</div>
                          <div className="text-xs text-slate-500">{a.section?.name ? `Section ${a.section.name}` : 'All sections'}</div>
                        </div>
                        <Button variant="danger" onClick={() => removeAllocation(a.id)}>Remove</Button>
                      </div>
                    )) : <p className="text-sm text-slate-500">No teacher assignments yet.</p>}
                  </div>
                </Card>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}