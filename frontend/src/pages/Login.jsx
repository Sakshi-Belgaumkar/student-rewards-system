import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../components/ProtectedRoute.jsx';
import { Alert, Button, Field } from '../components/ui.jsx';

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-shell">
      <section className="auth-art">
        <div className="auth-art-brand">CampusKind<span style={{color:'#bd858a'}}>.</span></div>
        <div className="auth-art-copy">
          <p style={{fontSize:'10px',letterSpacing:'2px',fontWeight:700,color:'#a16f76'}}>A CAMPUS REWARDS COMMUNITY</p>
          <h2>Small actions.<br/>Meaningful rewards.</h2>
          <p>Celebrate the things you contribute, discover new opportunities and make every campus moment count.</p>
        </div>
        <div className="auth-art-foot">A thoughtful way to recognise student contributions.</div>
      </section>
      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <div className="mb-6">
            <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-base font-bold text-white shadow-sm">ck.</span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            <p className="mt-2 text-sm text-slate-500">{subtitle}</p>
          </div>
          <div className="auth-card">{children}</div>
          <p className="mt-5 text-center text-sm text-slate-500">{footer}</p>
        </div>
      </section>
    </div>
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim() || !form.password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      const user = await login(form.email.trim(), form.password);
      navigate(homeFor(user), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Student Reward System"
      subtitle="Sign in to track points and redeem rewards"
      footer={<>New student? <Link to="/register" className="font-medium text-brand-700 hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Email" htmlFor="email" required>
          <input id="email" type="email" autoComplete="username" className="input" value={form.email} onChange={set('email')} placeholder="you@college.edu" autoFocus />
        </Field>
        <Field label="Password" htmlFor="password" required>
          <input id="password" type="password" autoComplete="current-password" className="input" value={form.password} onChange={set('password')} />
        </Field>
        <Button type="submit" loading={busy} className="w-full">Sign in</Button>
      </form>
    </AuthShell>
  );
}
