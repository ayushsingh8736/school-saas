import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, roleHome } from '../auth.jsx';
import { apiErrorMessage } from '../api.js';
import { Alert, Button, Card, Field, Input } from '../components/ui.jsx';

export default function ChangePassword() {
  const { user, changePassword, logout } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirm) { setError('New password and confirmation do not match'); return; }
    setLoading(true);
    try {
      const updated = await changePassword(currentPassword, newPassword);
      navigate(roleHome(updated), { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <Card className="w-full max-w-md">
        <h1 className="text-xl font-semibold text-slate-900">Set a new password</h1>
        <p className="mt-1 text-sm text-slate-500">{user?.loginId} must choose a private password before continuing.</p>
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && <Alert>{error}</Alert>}
          <Field label="Current password"><Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></Field>
          <Field label="New password" hint="At least 8 characters."><Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} /></Field>
          <Field label="Confirm new password"><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} /></Field>
          <div className="flex items-center justify-between gap-3">
            <Button type="submit" loading={loading}>Update password</Button>
            <Button type="button" variant="ghost" onClick={() => logout().then(() => navigate('/login', { replace: true }))}>Sign out</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}