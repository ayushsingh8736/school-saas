import { useEffect, useState } from 'react';
import { api, apiErrorMessage } from '../../api.js';
import { Alert, Button, Card, Field, Input, PageHeader, Spinner, Table } from '../../components/ui.jsx';

const emptyForm = { name: '', code: '' };

export default function Departments() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/school/departments');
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
      await api.post('/school/departments', form);
      setSuccess(`Department "${form.name}" created.`);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const columns = [
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Name' },
    { key: 'classes', label: 'Classes', render: (r) => r._count?.classes ?? 0 },
    { key: 'teachers', label: 'Teachers', render: (r) => r._count?.teachers ?? 0 },
    { key: 'subjects', label: 'Subjects', render: (r) => r._count?.subjects ?? 0 },
  ];

  return (
    <div>
      <PageHeader title="Departments" subtitle="Organise subjects, classes and teachers by department." />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-slate-800">Add department</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && <Alert>{error}</Alert>}
            {success && <Alert type="success">{success}</Alert>}
            <Field label="Name">
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Science"
                required
              />
            </Field>
            <Field label="Code">
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="SCI"
                required
              />
            </Field>
            <Button type="submit" loading={saving} className="w-full">
              Create department
            </Button>
          </form>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">All departments</h2>
            <Button variant="secondary" onClick={load} loading={loading}>
              Refresh
            </Button>
          </div>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Spinner /> Loading...
            </div>
          ) : (
            <Table columns={columns} rows={rows} empty="No departments yet" />
          )}
        </Card>
      </div>
    </div>
  );
}
