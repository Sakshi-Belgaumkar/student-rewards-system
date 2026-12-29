import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { fmtDate } from '../services/format.js';
import { StatusBadge } from '../components/ui.jsx';

// Reusable detail card. Kept outside Profile to prevent remounting.
function DetailCard({ label, value, icon, color = 'rose' }) {
  let colorClass = 'bg-[#f5e5e7] text-[#bd858a]';

  if (color === 'purple') {
    colorClass = 'bg-[#eee7f2] text-[#947b9e]';
  } else if (color === 'peach') {
    colorClass = 'bg-[#f9eae0] text-[#bd896d]';
  }

  return (
    <div className="rounded-2xl border border-[#f0e2df] bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-md">
      <div className="flex items-center gap-4">
        <div className={'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ' + colorClass}>
          {icon}
        </div>

        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#a18e8b]">
            {label}
          </p>
          <p className="mt-1 break-words text-sm font-semibold text-[#493b3b]">
            {value || 'Not available'}
          </p>
        </div>
      </div>
    </div>
  );
}

// Reusable password input. Kept outside Profile to preserve focus.
function PasswordInput({
  label,
  name,
  value,
  show,
  onToggle,
  onChange,
  placeholder,
  inputClass,
  labelClass
}) {
  return (
    <div>
      <label className={labelClass}>{label}</label>

      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required
          className={inputClass + ' pr-16'}
        />

        <button
          type="button"
          onClick={onToggle}
          className="absolute right-4 top-1/2 mt-1 -translate-y-1/2 text-xs font-semibold text-[#ad7d82] hover:text-[#80575d]"
        >
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  );
}

export default function Profile() {
  const { user, updateUser } = useAuth();

  const [activeTab, setActiveTab] = useState('My Details');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    department: '',
    study_year: '',
    designation: ''
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (!user) return;

    setForm({
      full_name: user.full_name || '',
      email: user.email || '',
      department: user.department || '',
      study_year: user.study_year || '',
      designation: user.designation || ''
    });
  }, [user]);

  const inputClass =
    'mt-2 w-full rounded-xl border border-[#eadbd8] bg-white px-4 py-3 text-sm text-[#493b3b] outline-none transition focus:border-[#bd858a] focus:ring-2 focus:ring-[#bd858a]/20 disabled:bg-[#f8f4f2] disabled:text-[#8f8080]';

  const labelClass = 'text-sm font-medium text-[#715c5c]';

  const resetMessages = () => {
    setMessage('');
    setError('');
  };

  const updateField = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const startEditing = () => {
    setForm({
      full_name: user.full_name || '',
      email: user.email || '',
      department: user.department || '',
      study_year: user.study_year || '',
      designation: user.designation || ''
    });

    setEditing(true);
    resetMessages();
  };

  const cancelEditing = () => {
    setForm({
      full_name: user.full_name || '',
      email: user.email || '',
      department: user.department || '',
      study_year: user.study_year || '',
      designation: user.designation || ''
    });

    setEditing(false);
    resetMessages();
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    resetMessages();

    if (!form.full_name.trim() || !form.email.trim()) {
      setError('Please enter your name and email address.');
      return;
    }

    setSaving(true);

    try {
      const body = {
        full_name: form.full_name.trim(),
        email: form.email.trim()
      };

      if (isAdmin) {
        body.designation = form.designation.trim();
      } else {
        body.department = form.department.trim();
        body.study_year = Number(form.study_year);
      }

      const updatedUser = await api.updateProfile(body);

      updateUser(updatedUser);

      setEditing(false);
      setMessage('Your profile has been updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update your profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    resetMessages();

    if (!passwordForm.currentPassword) {
      setError('Please enter your current password.');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      setError('Your new password must contain at least 8 characters.');
      return;
    }

    if (passwordForm.newPassword === passwordForm.currentPassword) {
      setError('Your new password must be different from your current password.');
      return;
    }

    setChangingPassword(true);

    try {
      await api.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });

      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });

      setMessage('Your password has been changed successfully.');
    } catch (err) {
      setError(err.message || 'Unable to change your password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const togglePassword = (field) => {
    setShowPasswords((previous) => ({
      ...previous,
      [field]: !previous[field]
    }));
  };

  if (!user) return null;

  const tabs = ['My Details', 'Profile', 'Password'];

  const icons = {
    person: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-5 w-5">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c.5-4.5 3.5-7 8-7s7.5 2.5 8 7" />
      </svg>
    ),

    email: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-5 w-5">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </svg>
    ),

    role: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-5 w-5">
        <path d="M12 3 20 7v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),

    department: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-5 w-5">
        <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 9h.01M15 9h.01M9 12h.01M15 12h.01" />
      </svg>
    ),

    calendar: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-5 w-5">
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </svg>
    ),

    lock: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-5 w-5">
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </svg>
    )
  };

  return (
    <div className="-m-6 min-h-screen bg-[#faf5f2]">

      {/* Gradient Banner */}
      <div className="relative h-48 overflow-hidden bg-gradient-to-r from-[#c99b9e] via-[#e7c6bd] to-[#b9a9b9]">
        <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-white/10" />
        <div className="absolute -bottom-24 right-1/3 h-64 w-64 rounded-full bg-white/10" />

        <div className="absolute left-10 top-8">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/80">
            CampusKind
          </p>
          <h2 className="mt-3 font-serif text-3xl font-semibold text-white">
            Your Personal Space
          </h2>
          <p className="mt-2 text-sm text-white/80">
            Manage your account and personal information.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 pb-14">

        {/* Profile Header */}
        <div className="relative flex flex-col gap-5 border-b border-[#eadfda] pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">

            {/* Default Avatar */}
            <div className="-mt-14 flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[#f1dfe1] to-[#e4c8cf] shadow-lg">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                className="h-14 w-14 text-[#ad7c83]"
              >
                <circle cx="12" cy="8" r="4" />
                <path
                  d="M4.5 21c.5-4.2 3.4-6.5 7.5-6.5s7 2.3 7.5 6.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className="pb-1">
              <h1 className="font-serif text-3xl font-semibold text-[#403333]">
                {user.full_name}
              </h1>
              <p className="mt-1 text-sm text-[#8e7c7c]">
                {user.email}
              </p>
              <span className="mt-3 inline-flex rounded-full bg-[#f0e1e3] px-3 py-1 text-xs font-semibold text-[#a46f76]">
                {isAdmin ? 'Administrator' : 'Student'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('Profile');
              startEditing();
            }}
            className="rounded-xl bg-gradient-to-r from-[#bd858a] to-[#a989a5] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"
          >
            Edit Profile
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-7 flex gap-8 overflow-x-auto border-b border-[#eadfda]">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setActiveTab(tab);
                resetMessages();
              }}
              className={
                'whitespace-nowrap border-b-2 px-1 pb-4 text-sm transition ' +
                (activeTab === tab
                  ? 'border-[#bd858a] font-semibold text-[#493737]'
                  : 'border-transparent text-[#958787] hover:text-[#574747]')
              }
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Success and Error Messages */}
        {message && (
          <div className="mt-6 rounded-xl border border-green-200 bg-green-50 px-5 py-3 text-sm text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* MY DETAILS TAB */}
        {activeTab === 'My Details' && (
          <div className="mt-8">

            <div className="mb-7 rounded-2xl bg-gradient-to-r from-[#ead1d0] via-[#f2ded6] to-[#e5d9e9] p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#98777b]">
                Account Overview
              </p>
              <h2 className="mt-2 font-serif text-2xl font-semibold text-[#493b3b]">
                Welcome, {user.full_name?.split(' ')[0]}!
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#806c6c]">
                Here is an overview of your CampusKind account information.
                Keep your details accurate and up to date.
              </p>
            </div>

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#403333]">
                  My Details
                </h2>
                <p className="mt-1 text-sm text-[#968483]">
                  Your registered account information.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('Profile');
                  startEditing();
                }}
                className="rounded-lg border border-[#d9b7b8] bg-white px-4 py-2 text-sm font-semibold text-[#a46f76] transition hover:bg-[#f8eeee]"
              >
                Edit Information
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <DetailCard icon={icons.person} label="Full Name" value={user.full_name} />

              <DetailCard
                icon={icons.email}
                label="Email Address"
                value={user.email}
                color="peach"
              />

              <DetailCard
                icon={icons.role}
                label="Account Role"
                value={isAdmin ? 'Administrator' : 'Student'}
                color="purple"
              />

              {isAdmin ? (
                <>
                  <DetailCard
                    icon={icons.department}
                    label="Designation"
                    value={user.designation}
                    color="peach"
                  />
                  <DetailCard
                    icon={icons.person}
                    label="Administrator ID"
                    value={user.admin_id}
                    color="purple"
                  />
                </>
              ) : (
                <>
                  <DetailCard
                    icon={icons.department}
                    label="Department"
                    value={user.department}
                    color="peach"
                  />
                  <DetailCard
                    icon={icons.calendar}
                    label="Year of Study"
                    value={user.study_year ? 'Year ' + user.study_year : ''}
                    color="purple"
                  />
                  <DetailCard
                    icon={icons.person}
                    label="Register Number"
                    value={user.register_number}
                  />
                  <DetailCard
                    icon={icons.person}
                    label="Student ID"
                    value={user.student_id}
                    color="peach"
                  />
                </>
              )}

              <DetailCard
                icon={icons.calendar}
                label="Member Since"
                value={fmtDate(user.created_at)}
                color="purple"
              />
            </div>

            <div className="mt-6 rounded-2xl border border-[#eadfda] bg-white p-6 shadow-sm">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#493b3b]">
                    Account Status
                  </h3>
                  <p className="mt-1 text-sm text-[#968483]">
                    Current status of your CampusKind account.
                  </p>
                </div>
                <StatusBadge status={user.account_status} />
              </div>
            </div>
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'Profile' && (
          <div className="mt-8">

            <div className="mb-7 rounded-2xl bg-gradient-to-r from-[#ead1d0] via-[#f2ded6] to-[#e5d9e9] p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#98777b]">
                Personal Settings
              </p>
              <h2 className="mt-2 font-serif text-2xl font-semibold text-[#493b3b]">
                Profile Information
              </h2>
              <p className="mt-2 text-sm text-[#806c6c]">
                Manage and update your personal information.
              </p>
            </div>

            <form
              onSubmit={saveProfile}
              className="overflow-hidden rounded-2xl border border-[#eadfda] bg-white shadow-sm"
            >
              <div className="border-b border-[#f0e6e2] bg-gradient-to-r from-[#fbf2ef] to-[#f5edf4] px-6 py-5">
                <h3 className="font-serif text-lg font-semibold text-[#493b3b]">
                  Personal Information
                </h3>
                <p className="mt-1 text-xs text-[#968483]">
                  Update the details associated with your account.
                </p>
              </div>

              <div className="grid gap-6 p-6 sm:grid-cols-2">

                <div>
                  <label className={labelClass}>Full Name</label>
                  <input
                    name="full_name"
                    value={form.full_name}
                    onChange={updateField}
                    disabled={!editing}
                    required
                    maxLength={100}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Email Address</label>
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={updateField}
                    disabled={!editing}
                    required
                    maxLength={150}
                    className={inputClass}
                  />
                </div>

                {!isAdmin && (
                  <>
                    <div>
                      <label className={labelClass}>Department</label>
                      <input
                        name="department"
                        value={form.department}
                        onChange={updateField}
                        disabled={!editing}
                        required
                        maxLength={80}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Year of Study</label>
                      <select
                        name="study_year"
                        value={form.study_year}
                        onChange={updateField}
                        disabled={!editing}
                        required
                        className={inputClass}
                      >
                        <option value="">Select year</option>
                        {[1, 2, 3, 4, 5, 6].map((year) => (
                          <option key={year} value={year}>
                            Year {year}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className={labelClass}>Register Number</label>
                      <input
                        value={user.register_number || ''}
                        disabled
                        className={inputClass}
                      />
                      <p className="mt-1 text-xs text-[#a18e8b]">
                        Register number cannot be changed here.
                      </p>
                    </div>
                  </>
                )}

                {isAdmin && (
                  <>
                    <div>
                      <label className={labelClass}>Designation</label>
                      <input
                        name="designation"
                        value={form.designation}
                        onChange={updateField}
                        disabled={!editing}
                        required
                        maxLength={80}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Administrator ID</label>
                      <input
                        value={user.admin_id || ''}
                        disabled
                        className={inputClass}
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-3 border-t border-[#f0e6e2] bg-[#fdfaf9] px-6 py-5">
                {editing ? (
                  <>
                    <button
                      type="button"
                      onClick={cancelEditing}
                      disabled={saving}
                      className="rounded-xl border border-[#e5d6d2] bg-white px-5 py-2.5 text-sm font-semibold text-[#806c6c] transition hover:bg-[#f8eeee]"
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-gradient-to-r from-[#bd858a] to-[#a989a5] px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:shadow-lg disabled:opacity-60"
                    >
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={startEditing}
                    className="rounded-xl bg-gradient-to-r from-[#bd858a] to-[#a989a5] px-6 py-2.5 text-sm font-semibold text-white shadow-md transition hover:shadow-lg"
                  >
                    Edit Information
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* PASSWORD TAB */}
        {activeTab === 'Password' && (
          <div className="mt-8">

            <div className="mb-7 rounded-2xl bg-gradient-to-r from-[#ead1d0] via-[#f2ded6] to-[#e5d9e9] p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#98777b]">
                Security Settings
              </p>
              <h2 className="mt-2 font-serif text-2xl font-semibold text-[#493b3b]">
                Change Password
              </h2>
              <p className="mt-2 text-sm text-[#806c6c]">
                Keep your CampusKind account safe with a strong password.
              </p>
            </div>

            <div className="max-w-2xl overflow-hidden rounded-2xl border border-[#eadfda] bg-white shadow-sm">

              <div className="flex items-center gap-4 border-b border-[#f0e6e2] bg-gradient-to-r from-[#fbf2ef] to-[#f5edf4] px-6 py-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#f1e1e4] text-[#ad7c83]">
                  {icons.lock}
                </div>

                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#493b3b]">
                    Password Security
                  </h3>
                  <p className="text-xs text-[#968483]">
                    Verify your current password before updating.
                  </p>
                </div>
              </div>

              <form onSubmit={handlePasswordChange} className="space-y-5 p-6">

                <PasswordInput
                  label="Current Password"
                  name="currentPassword"
                  value={passwordForm.currentPassword}
                  show={showPasswords.current}
                  onToggle={() => togglePassword('current')}
                  onChange={(e) =>
                    setPasswordForm((previous) => ({
                      ...previous,
                      currentPassword: e.target.value
                    }))
                  }
                  placeholder="Enter your current password"
                  inputClass={inputClass}
                  labelClass={labelClass}
                />

                <PasswordInput
                  label="New Password"
                  name="newPassword"
                  value={passwordForm.newPassword}
                  show={showPasswords.new}
                  onToggle={() => togglePassword('new')}
                  onChange={(e) =>
                    setPasswordForm((previous) => ({
                      ...previous,
                      newPassword: e.target.value
                    }))
                  }
                  placeholder="Enter your new password"
                  inputClass={inputClass}
                  labelClass={labelClass}
                />

                <PasswordInput
                  label="Confirm New Password"
                  name="confirmPassword"
                  value={passwordForm.confirmPassword}
                  show={showPasswords.confirm}
                  onToggle={() => togglePassword('confirm')}
                  onChange={(e) =>
                    setPasswordForm((previous) => ({
                      ...previous,
                      confirmPassword: e.target.value
                    }))
                  }
                  placeholder="Confirm your new password"
                  inputClass={inputClass}
                  labelClass={labelClass}
                />

                <div className="rounded-xl bg-[#faf3f1] p-4">
                  <p className="text-xs font-semibold text-[#876c6d]">
                    Password Requirements
                  </p>
                  <ul className="mt-2 space-y-1 text-xs text-[#998685]">
                    <li>• At least 8 characters.</li>
                    <li>• At least one letter.</li>
                    <li>• At least one number.</li>
                    <li>• Must be different from your current password.</li>
                  </ul>
                </div>

                <div className="flex justify-end border-t border-[#f0e6e2] pt-5">
                  <button
                    type="submit"
                    disabled={changingPassword}
                    className="rounded-xl bg-gradient-to-r from-[#bd858a] to-[#a989a5] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:shadow-lg disabled:opacity-60"
                  >
                    {changingPassword ? 'Updating...' : 'Update Password'}
                  </button>
                </div>

              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}