import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, apiErrorMessage } from '../../api.js';
import { Alert, Button, Card, PageHeader, Spinner, StatCard, Table, Badge } from '../../components/ui.jsx';

const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

export default function TeacherDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  async function load() {
    setLoading(true);
    try { const { data } = await api.get('/school/teacher/dashboard'); setData(data); setError(''); }
    catch (err) { setError(apiErrorMessage(err)); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const slotCols = [
    { key: 'time', label: 'Time', render: (r) => `${r.startTime} - ${r.endTime}` },
    { key: 'class', label: 'Class', render: (r) => r.classRoom?.name || '—' },
    { key: 'section', label: 'Section', render: (r) => r.section?.name || 'All' },
    { key: 'subject', label: 'Subject', render: (r) => r.subject?.name || '—' },
    { key: 'room', label: 'Room', render: (r) => r.room || '—' },
  ];
  const studentCols = [
    { key: 'admissionNumber', label: 'Admission #' },
    { key: 'name', label: 'Name', render: (r) => r.displayName },
    { key: 'class', label: 'Class', render: (r) => r.classRoom?.name || '—' },
    { key: 'section', label: 'Section', render: (r) => r.section?.name || '—' },
  ];
  const leaveCols = [
    { key: 'dates', label: 'Dates', render: (r) => `${new Date(r.startDate).toLocaleDateString()} - ${new Date(r.endDate).toLocaleDateString()}` },
    { key: 'reason', label: 'Reason', render: (r) => r.reason || '—' },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status==='APPROVED'?'green':r.status==='REJECTED'?'red':'amber'}>{r.status}</Badge> },
  ];

  return (
    <div>
      <PageHeader title="Teacher Dashboard" subtitle={data?.teacher ? `${data.teacher.displayName} · ${data.teacher.employeeCode || ''}` : 'Your classes, students, and schedule'} actions={<Button variant="secondary" onClick={load} loading={loading}>Refresh</Button>} />
      {error && <Alert>{error}</Alert>}
      {loading && <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading...</div>}
      {data && !loading && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="My Classes" value={data.myClasses?.length || 0} />
            <StatCard label="My Students" value={data.myStudents?.length || 0} tone="green" />
            <StatCard label="Classes Today" value={data.classesToday?.length || 0} tone="amber" />
            <StatCard label="Leave Requests" value={data.leaves?.length || 0} tone="purple" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">My classes today ({data.today?.dayName})</h2>
                <Button variant="ghost" onClick={() => navigate('/teacher/timetable')}>Full timetable</Button>
              </div>
              <Table columns={slotCols} rows={data.classesToday || []} empty="No classes scheduled today" />
            </Card>

            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">Quick actions</h2>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => navigate('/teacher/attendance')}>Mark Attendance</Button>
                <Button variant="secondary" onClick={() => navigate('/teacher/timetable')}>View Timetable</Button>
                <Button variant="secondary" onClick={() => navigate('/teacher/leaves')}>Apply for Leave</Button>
                <Button variant="secondary" onClick={() => navigate('/teacher/calendar')}>View Calendar</Button>
              </div>
              <div className="mt-5">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">My classes</h3>
                <div className="flex flex-wrap gap-2">{(data.myClasses||[]).map(c => <Badge key={c.id} tone="blue">{c.name}</Badge>)}{!data.myClasses?.length && <span className="text-sm text-slate-500">No class assignments yet.</span>}</div>
              </div>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-4 text-sm font-semibold text-slate-800">My students</h2>
              <Table columns={studentCols} rows={(data.myStudents || []).slice(0, 20)} empty="No students in assigned classes" />
            </Card>
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">Recent leave requests</h2>
                <Button variant="ghost" onClick={() => navigate('/teacher/leaves')}>All</Button>
              </div>
              <Table columns={leaveCols} rows={data.leaves || []} empty="No leave requests yet" />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}