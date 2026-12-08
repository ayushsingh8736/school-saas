import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, roleHome } from '../auth.jsx';
import { apiErrorMessage } from '../api.js';
import { Alert, Button, Field, Input } from '../components/ui.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (user) navigate(roleHome(user), { replace: true }); }, [user, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const loggedIn = await login(identifier.trim(), password);
      navigate(roleHome(loggedIn), { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-700 via-brand-600 to-brand-500 p-10 text-white md:flex">
        <div className="flex items-center gap-2">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-white/20 text-sm font-bold">SA</div>
          <span className="text-lg font-semibold">School SaaS</span>
        </div>
        <div>
          <h1 className="max-w-md text-3xl font-bold leading-tight">Multi-tenant school management, connected end to end.</h1>
          <p className="mt-4 max-w-md text-brand-100">Admin, teacher, and student portals with classes, timetable, attendance, calendar, and leave workflows.</p>
        </div>
        <p className="text-xs text-brand-100">Local development · API v1</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>
            <p className="mt-1 text-sm text-slate-500">Sign in with your login ID or email.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert>{error}</Alert>}
            <Field label="Login ID or Email">
              <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="your login id" autoComplete="username" required />
            </Field>
            <Field label="Password">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" required />
            </Field>
            <Button type="submit" loading={loading} className="w-full">Sign in</Button>
          </form>

          <p className="mt-6 text-xs text-slate-400">Use the credentials provided by your school admin or platform admin.</p>
        </div>
      </div>
    </div>
  );
}