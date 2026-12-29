import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { homeFor } from '../components/ProtectedRoute.jsx';
import { Alert, Button, Field, Tabs, cx } from '../components/ui.jsx';
import { AuthShell } from './Login.jsx';

const EMPTY = {
  fullName: '', email: '', password: '', confirm: '',
  registerNumber: '', department: 'Bachelor in Computer Application', studyYear: '1',
  designation: '', adminCode: ''
};

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('STUDENT');
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const e = {};
    if (!form.fullName.trim()) e.fullName = 'Full name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      e.password = 'At least 8 characters, with a letter and a number.';
    }
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match.';
    if (role === 'STUDENT') {
      if (!form.registerNumber.trim()) e.registerNumber = 'Register number is required.';
      if (!form.department.trim()) e.department = 'Department is required.';
    } else if (!form.adminCode.trim()) {
      e.adminCode = 'Administrator registration code is required.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    setServerError('');
    if (!validate()) return;
    setBusy(true);
    try {
      const payload = {
        role,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(role === 'STUDENT'
          ? { registerNumber: form.registerNumber.trim(), department: form.department.trim(), studyYear: Number(form.studyYear) }
          : { adminCode: form.adminCode.trim(), designation: form.designation.trim() })
      };
      const user = await register(payload);
      navigate(homeFor(user), { replace: true });
    } catch (err) {
      setServerError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const inp = (k) => cx('input', errors[k] && 'input-error');

  return (
    <AuthShell
      title="Create your account"
      subtitle="Register to earn and redeem reward points"
      footer={<>Already registered? <Link to="/login" className="font-medium text-brand-700 hover:underline">Sign in</Link></>}
    >
      <div className="flex justify-center">
        <Tabs value={role} onChange={(r) => { setRole(r); setErrors({}); setServerError(''); }} tabs={[{ value: 'STUDENT', label: 'Student' }, { value: 'ADMIN', label: 'Administrator' }]} />
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {serverError && <Alert tone="error">{serverError}</Alert>}
        <Field label="Full name" htmlFor="fullName" error={errors.fullName} required>
          <input id="fullName" className={inp('fullName')} value={form.fullName} onChange={set('fullName')} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email} required>
          <input id="email" type="email" className={inp('email')} value={form.email} onChange={set('email')} />
        </Field>

        {role === 'STUDENT' ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Register number" htmlFor="reg" error={errors.registerNumber} required>
                <input id="reg" className={inp('registerNumber')} value={form.registerNumber} onChange={set('registerNumber')} placeholder="01FE24BCA000" />
              </Field>
              <Field label="Year of study" htmlFor="year" required>
                <select id="year" className="input" value={form.studyYear} onChange={set('studyYear')}>
                  {[1, 2, 3, 4].map((y) => <option key={y} value={y}>Year {y}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Department" htmlFor="dept" error={errors.department} required>
              <input id="dept" className={inp('department')} value={form.department} onChange={set('department')} />
            </Field>
          </>
        ) : (
          <>
            <Field label="Designation" htmlFor="designation" hint="Optional, e.g. Student Coordinator">
              <input id="designation" className="input" value={form.designation} onChange={set('designation')} />
            </Field>
            <Field label="Administrator registration code" htmlFor="adminCode" error={errors.adminCode} required>
              <input id="adminCode" type="password" className={inp('adminCode')} value={form.adminCode} onChange={set('adminCode')} />
            </Field>
          </>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Password" htmlFor="password" error={errors.password} required>
            <input id="password" type="password" autoComplete="new-password" className={inp('password')} value={form.password} onChange={set('password')} />
          </Field>
          <Field label="Confirm password" htmlFor="confirm" error={errors.confirm} required>
            <input id="confirm" type="password" autoComplete="new-password" className={inp('confirm')} value={form.confirm} onChange={set('confirm')} />
          </Field>
        </div>
        <Button type="submit" loading={busy} className="w-full">Create account</Button>
      </form>
    </AuthShell>
  );
}
