import { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../../api.js';
import { Alert, Button, Card, Field, Input, PageHeader, Select, Spinner, Table } from '../../components/ui.jsx';

const emptyForm = { firstName: '', lastName: '', email: '', password: '', departmentId: '', qualification: '' };

export default function Teachers() {
  const [rows, setRows] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    setLoading(true);
    try {
      const [teachersRes, deptRes] = await Promise.all([
        api.get('/school/teachers'),
        api.get('/school/departments'),
      ]);
      setRows(teachersRes.data.data);
      setDepartments(deptRes.data.data);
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
      const { data } = await api.post('/school/teachers', {
        ...form,
        departmentId: form.departmentId || null,
        qualification: form.qualification || null,
      });
      setSuccess(`Teacher created. Login ID: ${data.loginId} (password: the one you set).`);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const columns = [
    { key: 'employeeCode', label: 'Employee #' },
    { key: 'name', label: 'Name', render: (r) => `${r.firstName} ${r.lastName}` },
    { key: 'email', label: 'Email', render: (r) => r.email || '—' },
    { key: 'department', label: 'Department', render: (r) => r.department?.name || '—' },
    { key: 'loginId', label: 'Login ID', render: (r) => r.user?.loginId || '—' },
  ];

  return (
    <div>
      <PageHeader title="Teachers" subtitle="Creating a teacher also creates their login account." />

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-slate-800">Add teacher</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && <Alert>{error}</Alert>}
            {success && <Alert type="success">{success}</Alert>}
            <div className="grid grid-cols-2 gap-3">
              <Field label="First name">
                <Input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
              </Field>
              <Field label="Last name">
                <Input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
              </Field>
            </div>
            <Field label="Email">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </Field>
            <Field label="Initial password" hint="Minimum 8 characters; share it with the teacher.">
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                minLength={8}
              />
            </Field>
            <Field label="Department (optional)">
              <Select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                <option value="">No department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Qualification (optional)">
              <Input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} placeholder="M.Sc, B.Ed" />
            </Field>
            <Button type="submit" loading={saving} className="w-full">
              Create teacher
            </Button>
          </form>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">All teachers</h2>
            <Button variant="secondary" onClick={load} loading={loading}>
              Refresh
            </Button>
          </div>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Spinner /> Loading...
            </div>
          ) : (
            <Table columns={columns} rows={rows} empty="No teachers yet" />
          )}
        </Card>
      </div>
    </div>
  );
}
