import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, Check, Eye, EyeOff, Leaf } from 'lucide-react';
import { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Spinner } from '../components/common/ui';

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="leaf-pattern flex items-center justify-center px-4 py-14">
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}
        className="card w-full max-w-md p-8 shadow-lift"
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-leaf-400 to-forest-700 text-white shadow-soft">
          <Leaf className="h-7 w-7" />
        </span>
        <h1 className="mt-5 text-center font-display text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="muted mt-1.5 text-center text-sm">{subtitle}</p>
        <div className="mt-7">{children}</div>
        <div className="muted mt-6 text-center text-sm">{footer}</div>
      </motion.div>
    </div>
  );
}

function FormError({ message }) {
  if (!message) return null;
  return (
    <p className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300" role="alert">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {message}
    </p>
  );
}

function PasswordField({ id, label, value, onChange, autoComplete, placeholder }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id} type={visible ? 'text' : 'password'} className="input pr-11" value={value}
          onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} required
        />
        <button
          type="button" onClick={() => setVisible((v) => !v)}
          className="muted absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 hover:opacity-70"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}

export function passwordStrength(password) {
  const checks = [
    { label: 'At least 8 characters', ok: password.length >= 8 },
    { label: 'Upper and lower case letters', ok: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: 'Contains a number', ok: /\d/.test(password) },
    { label: 'Contains a symbol', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.ok).length;
  return { checks, score, label: ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][score] };
}

function StrengthMeter({ password }) {
  if (!password) return null;
  const { checks, score, label } = passwordStrength(password);
  const colours = ['bg-red-500', 'bg-red-500', 'bg-amber-500', 'bg-leaf-500', 'bg-forest-600'];
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="surface-muted h-2 flex-1 overflow-hidden rounded-full">
          <div className={`h-full rounded-full transition-all ${colours[score]}`} style={{ width: `${(score / 4) * 100}%` }} />
        </div>
        <span className="text-xs font-semibold">{label}</span>
      </div>
      <ul className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
        {checks.map((check) => (
          <li key={check.label} className={`flex items-center gap-1.5 ${check.ok ? 'text-forest-700 dark:text-leaf-400' : 'muted'}`}>
            <Check className={`h-3.5 w-3.5 ${check.ok ? '' : 'opacity-30'}`} /> {check.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await login(email.trim(), password);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Could not log in. Check your email and password.'));
    } finally { setBusy(false); }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to scan leaves and review your crop history."
      footer={<>New to PlantCare AI? <Link to="/register" className="font-semibold text-forest-700 hover:underline dark:text-leaf-400">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <FormError message={error} />
        <div>
          <label className="label" htmlFor="login-email">Email</label>
          <input id="login-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@farm.example" required />
        </div>
        <PasswordField id="login-password" label="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Your password" />
        <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Log in
        </button>
      </form>
    </AuthShell>
  );
}

export function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 8) { setError('Password must be at least 8 characters long.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true); setError(null);
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Could not create your account. Please try again.'));
    } finally { setBusy(false); }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start scanning leaves and tracking crop health today."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-forest-700 hover:underline dark:text-leaf-400">Log in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <FormError message={error} />
        <div>
          <label className="label" htmlFor="register-name">Full name</label>
          <input id="register-name" type="text" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your name" required />
        </div>
        <div>
          <label className="label" htmlFor="register-email">Email</label>
          <input id="register-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@farm.example" required />
        </div>
        <div>
          <PasswordField id="register-password" label="Password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Choose a strong password" />
          <StrengthMeter password={password} />
        </div>
        <PasswordField id="register-confirm" label="Confirm password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" placeholder="Repeat your password" />
        <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />} Create account
        </button>
      </form>
    </AuthShell>
  );
}
