import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, KeyRound, LogOut, Save } from 'lucide-react';
import client, { dataOf, errorMessage, fmtDateOnly } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge, PageHeader, Spinner } from '../components/common/ui';

function Notice({ kind, message }) {
  if (!message) return null;
  const ok = kind === 'success';
  return (
    <p className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${ok ? 'bg-forest-50 text-forest-800 dark:bg-forest-900/60 dark:text-forest-100' : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'}`} role={ok ? 'status' : 'alert'}>
      {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />} {message}
    </p>
  );
}

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState(null);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileBusy(true); setProfileNotice(null);
    try {
      const res = await client.put('/auth/profile', { name: name.trim(), email: email.trim() });
      const updated = dataOf(res)?.user || dataOf(res);
      if (updated?.id) setUser(updated);
      setProfileNotice({ kind: 'success', message: 'Profile updated.' });
    } catch (err) {
      setProfileNotice({ kind: 'error', message: errorMessage(err, 'Could not update your profile.') });
    } finally { setProfileBusy(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setPasswordNotice({ kind: 'error', message: 'New password must be at least 8 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordNotice({ kind: 'error', message: 'New passwords do not match.' });
      return;
    }
    setPasswordBusy(true); setPasswordNotice(null);
    try {
      await client.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setPasswordNotice({ kind: 'success', message: 'Password changed.' });
    } catch (err) {
      setPasswordNotice({ kind: 'error', message: errorMessage(err, 'Could not change your password.') });
    } finally { setPasswordBusy(false); }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div>
      <PageHeader title="Profile" subtitle="Manage your account details and password." />
      <div className="grid max-w-4xl gap-6 lg:grid-cols-[280px_1fr]">
        <section className="card h-fit p-6 text-center">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-leaf-400 to-forest-700 text-3xl font-bold text-white shadow-soft">
            {(user?.name || user?.email || '?').trim().charAt(0).toUpperCase()}
          </span>
          <h2 className="mt-4 font-semibold">{user?.name}</h2>
          <p className="muted break-all text-sm">{user?.email}</p>
          <div className="mt-3"><Badge value={user?.role} /></div>
          {user?.createdAt && <p className="muted mt-3 text-xs">Member since {fmtDateOnly(user.createdAt)}</p>}
          <button type="button" onClick={handleLogout} className="btn-secondary mt-6 w-full text-red-600">
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </section>

        <div className="space-y-6">
          <form onSubmit={saveProfile} className="card space-y-4 p-6">
            <h2 className="font-semibold">Account details</h2>
            <Notice kind={profileNotice?.kind} message={profileNotice?.message} />
            <div>
              <label className="label" htmlFor="profile-name">Full name</label>
              <input id="profile-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
            </div>
            <div>
              <label className="label" htmlFor="profile-email">Email</label>
              <input id="profile-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </div>
            <button type="submit" className="btn-primary" disabled={profileBusy}>
              {profileBusy ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Save changes
            </button>
          </form>

          <form onSubmit={changePassword} className="card space-y-4 p-6">
            <h2 className="font-semibold">Change password</h2>
            <Notice kind={passwordNotice?.kind} message={passwordNotice?.message} />
            <div>
              <label className="label" htmlFor="current-password">Current password</label>
              <input id="current-password" type="password" className="input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="new-password">New password</label>
                <input id="new-password" type="password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" required />
              </div>
              <div>
                <label className="label" htmlFor="confirm-password">Confirm new password</label>
                <input id="confirm-password" type="password" className="input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required />
              </div>
            </div>
            <button type="submit" className="btn-primary" disabled={passwordBusy}>
              {passwordBusy ? <Spinner className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />} Change password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
