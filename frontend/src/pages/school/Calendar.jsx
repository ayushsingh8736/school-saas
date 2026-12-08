import { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../../api.js';
import { useAuth, isSchoolAdmin } from '../../auth.jsx';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Spinner, Table, Badge } from '../../components/ui.jsx';

const empty = { title:'', description:'', type:'GENERAL', startAt:'', endAt:'', allDay:false, location:'' };
const fmt = (v) => { try { return new Date(v).toLocaleString(); } catch { return v; } };

export default function CalendarPage() {
  const { user } = useAuth();
  const admin = isSchoolAdmin(user);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    setLoading(true);
    try { const { data } = await api.get('/school/calendar'); setRows(data.data || []); setError(''); }
    catch (err) { setError(apiErrorMessage(err)); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function create(e) {
    e.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      await api.post('/school/calendar', { ...form, startAt: new Date(form.startAt).toISOString(), endAt: new Date(form.endAt).toISOString() });
      setSuccess('Event created.'); setForm(empty); await load();
    } catch (err) { setError(apiErrorMessage(err)); } finally { setSaving(false); }
  }
  async function remove(id) {
    if (!confirm('Delete this event?')) return;
    try { await api.delete(`/school/calendar/${id}`); await load(); } catch (err) { setError(apiErrorMessage(err)); }
  }

  const columns = [
    { key: 'title', label: 'Title' },
    { key: 'type', label: 'Type', render: (r) => <Badge tone={r.type === 'EXAM' ? 'amber' : r.type === 'HOLIDAY' ? 'green' : 'blue'}>{r.type}</Badge> },
    { key: 'startAt', label: 'Start', render: (r) => fmt(r.startAt) },
    { key: 'endAt', label: 'End', render: (r) => fmt(r.endAt) },
    { key: 'location', label: 'Location', render: (r) => r.location || '—' },
    ...(admin ? [{ key: 'actions', label: 'Actions', render: (r) => <Button variant="danger" onClick={() => remove(r.id)}>Delete</Button> }] : []),
  ];

  return (
    <div>
      <PageHeader title="Academic Calendar" subtitle={admin ? 'Create exams, holidays, and school events.' : 'School events, exams, and holidays.'} />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {success && <div className="mb-4"><Alert type="success">{success}</Alert></div>}
      <div className={`grid gap-6 ${admin ? 'lg:grid-cols-[380px_1fr]' : ''}`}>
        {admin && (
          <Card>
            <h2 className="mb-4 text-sm font-semibold text-slate-800">Add event</h2>
            <form onSubmit={create} className="space-y-3">
              <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
              <Field label="Type">
                <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="GENERAL">General</option>
                  <option value="EXAM">Exam</option>
                  <option value="HOLIDAY">Holiday</option>
                  <option value="EVENT">Event</option>
                </Select>
              </Field>
              <Field label="Start"><Input type="datetime-local" value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} required /></Field>
              <Field label="End"><Input type="datetime-local" value={form.endAt} onChange={(e) => setForm({ ...form, endAt: e.target.value })} required /></Field>
              <Field label="Location (optional)"><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></Field>
              <Field label="Description (optional)"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
              <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.allDay} onChange={(e) => setForm({ ...form, allDay: e.target.checked })} /> All day</label>
              <Button type="submit" loading={saving} className="w-full">Create event</Button>
            </form>
          </Card>
        )}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Events</h2>
            <Button variant="secondary" onClick={load} loading={loading}>Refresh</Button>
          </div>
          {loading ? <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading...</div> : <Table columns={columns} rows={rows} empty="No calendar events yet" />}
        </Card>
      </div>
    </div>
  );
}