import { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../../api.js';
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Spinner, StatCard, Table } from '../../components/ui.jsx';

const emptyForm = {
  name: '',
  code: '',
  city: '',
  adminFirstName: '',
  adminLastName: '',
  adminEmail: '',
  adminPassword: '',
};

export default function Schools() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/platform/schools');
      setRows(data.data);
      setError('');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await api.post('/platform/schools', {
        name: form.name,
        code: form.code,
        city: form.city,
        admin: {
          firstName: form.adminFirstName,
          lastName: form.adminLastName,
          email: form.adminEmail,
          password: form.adminPassword,
        },
      });
      setSuccess(
        `School "${data.school.name}" created. School admin login ID: ${data.admin.loginId} (email: ${data.admin.email}).`,
      );
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const totals = {
    schools: rows.length,
    students: rows.reduce((sum, r) => sum + (r.counts?.students || 0), 0),
    teachers: rows.reduce((sum, r) => sum + (r.counts?.teachers || 0), 0),
    active: rows.filter((r) => r.status === 'ACTIVE').length,
  };

  const columns = [
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'School' },
    { key: 'city', label: 'City', render: (r) => r.city || '—' },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <Badge tone={r.status === 'ACTIVE' ? 'green' : 'amber'}>{r.status}</Badge>,
    },
    {
      key: 'plan',
      label: 'Plan',
      render: (r) => (r.subscription ? `${r.subscription.plan?.name || '—'} (${r.subscription.status})` : '—'),
    },
    { key: 'students', label: 'Students', render: (r) => r.counts?.students ?? 0 },
    { key: 'teachers', label: 'Teachers', render: (r) => r.counts?.teachers ?? 0 },
  ];

  return (
    <div>
      <PageHeader title="Schools" subtitle="Provision tenant schools and their first School Admin account." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Schools" value={totals.schools} />
        <StatCard label="Active" value={totals.active} tone="green" />
        <StatCard label="Students" value={totals.students} tone="purple" />
        <StatCard label="Teachers" value={totals.teachers} tone="amber" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-slate-800">Create school</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && <Alert>{error}</Alert>}
            {success && <Alert type="success">{success}</Alert>}
            <Field label="School name">
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Green Valley School" required />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="School code" hint="e.g. GVS01">
                <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="GVS01" required />
              </Field>
              <Field label="City">
                <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Delhi" />
              </Field>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">First School Admin</p>
              <div className="grid grid-cols-2 gap-3">
                <Field label="First name">
                  <Input value={form.adminFirstName} onChange={(e) => setForm({ ...form, adminFirstName: e.target.value })} required />
                </Field>
                <Field label="Last name">
                  <Input value={form.adminLastName} onChange={(e) => setForm({ ...form, adminLastName: e.target.value })} required />
                </Field>
              </div>
              <div className="mt-3 space-y-3">
                <Field label="Admin email">
                  <Input type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} required />
                </Field>
                <Field label="Admin password" hint="Minimum 8 characters.">
                  <Input
                    type="password"
                    value={form.adminPassword}
                    onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                    required
                    minLength={8}
                  />
                </Field>
              </div>
            </div>

            <Button type="submit" loading={saving} className="w-full">
              Create school
            </Button>
          </form>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">All schools</h2>
            <Button variant="secondary" onClick={load} loading={loading}>
              Refresh
            </Button>
          </div>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Spinner /> Loading...
            </div>
          ) : (
            <Table columns={columns} rows={rows} empty="No schools yet" />
          )}
        </Card>
      </div>
    </div>
  );
}
