import { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../../api.js';
import { useAuth, isSchoolAdmin } from '../../auth.jsx';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Spinner, Table, Badge } from '../../components/ui.jsx';

const empty = { type:'LEAVE', startDate:'', endDate:'', reason:'' };
const fmt = (v) => { try { return new Date(v).toLocaleDateString(); } catch { return v; } };

export default function Leaves() {
  const { user } = useAuth();
  const admin = isSchoolAdmin(user);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [decision, setDecision] = useState({ id:null, action:null, reason:'' });

  async function load() {
    setLoading(true);
    try { const { data } = await api.get('/school/leaves'); setRows(data.data || []); setError(''); }
    catch (err) { setError(apiErrorMessage(err)); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      await api.post('/school/leaves', form);
      setSuccess('Leave request submitted.'); setForm(empty); await load();
    } catch (err) { setError(apiErrorMessage(err)); } finally { setSaving(false); }
  }

  async function act(row, action) {
    if (action === 'reject') { setDecision({ id: row.id, action, reason: '' }); return; }
    try { await api.post(`/school/leaves/${row.id}/approve`, {}); setSuccess('Leave approved.'); await load(); }
    catch (err) { setError(apiErrorMessage(err)); }
  }
  async function submitDecision(e) {
    e.preventDefault();
    try {
      await api.post(`/school/leaves/${decision.id}/reject`, { decisionReason: decision.reason });
      setSuccess('Leave rejected.'); setDecision({ id:null, action:null, reason:'' }); await load();
    } catch (err) { setError(apiErrorMessage(err)); }
  }

  const columns = [
    ...(admin ? [{ key: 'user', label: 'Requester', render: (r) => <div><div className="font-medium">{r.user?.displayName}</div><div className="text-xs text-slate-400">{r.user?.role} · {r.user?.loginId}</div></div> }] : []),
    { key: 'type', label: 'Type' },
    { key: 'dates', label: 'Dates', render: (r) => `${fmt(r.startDate)} - ${fmt(r.endDate)}` },
    { key: 'reason', label: 'Reason', render: (r) => r.reason || '—' },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'APPROVED' ? 'green' : r.status === 'REJECTED' ? 'red' : 'amber'}>{r.status}</Badge> },
    { key: 'decisionReason', label: 'Admin note', render: (r) => r.decisionReason || '—' },
    ...(admin ? [{ key: 'actions', label: 'Actions', render: (r) => r.status === 'PENDING' ? (
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => act(r,'approve')}>Approve</Button>
        <Button variant="danger" onClick={() => act(r,'reject')}>Reject</Button>
      </div>
    ) : '—' }] : []),
  ];

  return (
    <div>
      <PageHeader title="Leave Requests" subtitle={admin ? 'Review and decide leave requests. Rejection requires a reason.' : 'Apply for leave and track status.'} />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {success && <div className="mb-4"><Alert type="success">{success}</Alert></div>}

      <div className={`grid gap-6 ${admin ? '' : 'lg:grid-cols-[380px_1fr]'}`}>
        {!admin && (
          <Card>
            <h2 className="mb-4 text-sm font-semibold text-slate-800">Apply for leave</h2>
            <form onSubmit={submit} className="space-y-3">
              <Field label="Type">
                <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                  <option value="LEAVE">Leave</option>
                  <option value="SICK">Sick</option>
                  <option value="PERSONAL">Personal</option>
                  <option value="OTHER">Other</option>
                </Select>
              </Field>
              <Field label="Start date"><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required /></Field>
              <Field label="End date"><Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required /></Field>
              <Field label="Reason"><Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Reason for leave" required /></Field>
              <Button type="submit" loading={saving} className="w-full">Submit request</Button>
            </form>
          </Card>
        )}

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">{admin ? 'All requests' : 'My requests'}</h2>
            <Button variant="secondary" onClick={load} loading={loading}>Refresh</Button>
          </div>
          {loading ? <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading...</div> : <Table columns={columns} rows={rows} empty="No leave requests" />}
        </Card>
      </div>

      {decision.id && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">Reject leave request</h3>
            <p className="mt-1 text-sm text-slate-500">A reason is required for rejection.</p>
            <form onSubmit={submitDecision} className="mt-4 space-y-3">
              <Field label="Reason"><Input value={decision.reason} onChange={(e) => setDecision({ ...decision, reason: e.target.value })} required placeholder="Why is this rejected?" /></Field>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setDecision({ id:null, action:null, reason:'' })}>Cancel</Button>
                <Button type="submit" variant="danger">Reject</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}