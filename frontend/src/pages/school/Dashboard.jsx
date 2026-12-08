import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, apiErrorMessage } from '../../api.js';
import { Alert, Card, PageHeader, Spinner, StatCard, Button, Badge } from '../../components/ui.jsx';

function fmtDate(v) { try { return new Date(v).toLocaleString(); } catch { return String(v); } }
function fmtDay(v) { try { return new Date(v).toLocaleDateString(); } catch { return String(v); } }

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/school/overview');
      setData(data);
      setError('');
    } catch (err) { setError(apiErrorMessage(err)); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  return (
    <div>
      <PageHeader
        title={data?.school?.name || 'School overview'}
        subtitle={data ? `School code ${data.school.code} · status ${data.school.status}` : 'Live school dashboard'}
        actions={<Button variant="secondary" onClick={load} loading={loading}>Refresh</Button>}
      />

      {error && <Alert>{error}</Alert>}
      {loading && <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner /> Loading overview...</div>}

      {data && !loading && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Departments" value={data.counts.departments} />
            <StatCard label="Classes" value={data.counts.classes} tone="purple" />
            <StatCard label="Teachers" value={data.counts.teachers} tone="amber" />
            <StatCard label="Students" value={data.counts.students} tone="green" />
            <StatCard label="Active Students" value={data.counts.activeStudents} tone="blue" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <h2 className="text-sm font-semibold text-slate-800">Quick links</h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => navigate('/school/students')}>Admit Student</Button>
                <Button variant="secondary" onClick={() => navigate('/school/teachers')}>Add Teacher</Button>
                <Button variant="secondary" onClick={() => navigate('/school/classes')}>Manage Classes</Button>
                <Button variant="secondary" onClick={() => navigate('/school/timetable')}>Create Timetable</Button>
                <Button variant="secondary" onClick={() => navigate('/school/calendar')}>Calendar</Button>
                <Button variant="secondary" onClick={() => navigate('/school/leaves')}>Leave Requests</Button>
              </div>
              <p className="mt-4 text-xs text-slate-400">All data is scoped to your school via your access token.</p>
            </Card>

            <Card className="lg:col-span-1">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-800">Upcoming calendar</h2>
                <Button variant="ghost" onClick={() => navigate('/school/calendar')}>Open</Button>
              </div>
              {data.upcomingEvents?.length ? (
                <ul className="space-y-3">
                  {data.upcomingEvents.map((e) => (
                    <li key={e.id} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2 last:border-0">
                      <div>
                        <div className="text-sm font-medium text-slate-800">{e.title}</div>
                        <div className="text-xs text-slate-500">{fmtDay(e.startAt)}{e.location ? ` ? ${e.location}` : ''}</div>
                      </div>
                      <Badge tone={e.type === 'EXAM' ? 'amber' : e.type === 'HOLIDAY' ? 'green' : 'blue'}>{e.type}</Badge>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-500">No upcoming events.</p>}
            </Card>

            <Card className="lg:col-span-1">
              <h2 className="mb-3 text-sm font-semibold text-slate-800">Recent activity</h2>
              {data.recentActivity?.length ? (
                <ul className="space-y-3">
                  {data.recentActivity.map((a, i) => (
                    <li key={i} className="border-b border-slate-100 pb-2 last:border-0">
                      <div className="text-sm text-slate-700">{a.label}</div>
                      <div className="text-xs text-slate-400">{fmtDate(a.at)}{a.meta ? ` ? ${a.meta}` : ''}</div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-500">No recent activity yet.</p>}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
