import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, apiErrorMessage } from '../../api.js';
import { Alert, Button, Card, PageHeader, Spinner, StatCard, Table, Badge } from '../../components/ui.jsx';

export default function StudentDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  async function load() {
    setLoading(true);
    try { const { data } = await api.get('/school/student/dashboard'); setData(data); setError(''); }
    catch (err) { setError(apiErrorMessage(err)); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const subjectCols = [
    { key: 'subject', label: 'Subject', render: (r) => `${r.subject?.name || '—'} (${r.subject?.code || ''})` },
    { key: 'teacher', label: 'Teacher', render: (r) => r.teacher?.displayName || '—' },
  ];
  const attCols = [
    { key: 'date', label: 'Date', render: (r) => new Date(r.date).toLocaleDateString() },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'PRESENT' ? 'green' : r.status === 'ABSENT' ? 'red' : r.status === 'LATE' ? 'amber' : 'blue'}>{r.status}</Badge> },
    { key: 'remarks', label: 'Remarks', render: (r) => r.remarks || '—' },
  ];
  const ttCols = [
    { key: 'day', label: 'Day', render: (r) => r.dayName },
    { key: 'time', label: 'Time', render: (r) => `${r.startTime}-${r.endTime}` },
    { key: 'subject', label: 'Subject', render: (r) => r.subject?.name || '—' },
    { key: 'teacher', label: 'Teacher', render: (r) => r.teacher?.displayName || '—' },
  ];

  const present = (data?.attendance || []).filter(a => a.status === 'PRESENT').length;
  const totalAtt = (data?.attendance || []).length;

  return (
    <div>
      <PageHeader title="Student Dashboard" subtitle={data?.student ? `${data.student.displayName} · ${data.student.admissionNumber}` : 'Your class, subjects, attendance, and requests'} actions={<Button variant="secondary" onClick={load} loading={loading}>Refresh</Button>} />
      {error && <Alert>{error}</Alert>}
      {loading && <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading...</div>}
      {data && !loading && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Class" value={data.classRoom?.name || '—'} />
            <StatCard label="Section" value={data.section?.name || '—'} tone="purple" />
            <StatCard label="Subjects" value={data.subjects?.length || 0} tone="amber" />
            <StatCard label="Attendance" value={totalAtt ? `${present}/${totalAtt}` : '-'} tone="green" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-3 text-sm font-semibold text-slate-800">My profile</h2>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-slate-500">Name</dt><dd className="text-slate-800">{data.student?.displayName}</dd>
                <dt className="text-slate-500">Admission #</dt><dd className="text-slate-800">{data.student?.admissionNumber}</dd>
                <dt className="text-slate-500">Class</dt><dd className="text-slate-800">{data.classRoom?.name || '—'}</dd>
                <dt className="text-slate-500">Section</dt><dd className="text-slate-800">{data.section?.name || '—'}</dd>
                <dt className="text-slate-500">Class teacher</dt><dd className="text-slate-800">{data.classTeacher?.displayName || '—'}</dd>
                <dt className="text-slate-500">Login ID</dt><dd className="font-mono text-slate-800">{data.student?.user?.loginId || '—'}</dd>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => navigate('/student/timetable')}>View Timetable</Button>
                <Button variant="secondary" onClick={() => navigate('/student/leaves')}>Apply for Leave</Button>
                <Button variant="secondary" onClick={() => navigate('/student/calendar')}>Calendar</Button>
              </div>
            </Card>

            <Card>
              <h2 className="mb-4 text-sm font-semibold text-slate-800">Subjects & teachers</h2>
              <Table columns={subjectCols} rows={data.subjects || []} empty="No subjects assigned yet" />
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">Timetable</h2>
                <Button variant="ghost" onClick={() => navigate('/student/timetable')}>Open</Button>
              </div>
              <Table columns={ttCols} rows={(data.timetable || []).slice(0, 10)} empty="No timetable available" />
            </Card>
            <Card>
              <h2 className="mb-4 text-sm font-semibold text-slate-800">Attendance history</h2>
              <Table columns={attCols} rows={(data.attendance || []).slice(0, 10)} empty="No attendance records yet" />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
