import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Shield, GraduationCap, MailCheck, RefreshCw, KeyRound, LockKeyhole } from 'lucide-react';
import { PartnerLockup } from '../components/BrandLogos';
import ApplicationTracker from '../components/ApplicationTracker';
import {
  confirmPasswordResetCode,
  fetchDevOutbox,
  loginUser,
  PROGRAMME_TRACKS,
  registerApplicant,
  requestPasswordReset,
  resendVerificationCode,
  validateOutlookInEmailClient,
  validatePasswordPolicy,
  verifyApplicantEmail,
} from '../services/coeService';
import type { AuthUser, ProgrammeApplication } from '../types/coe';

export type { AuthUser };

const DEPARTMENTS = [
  'AI & ML',
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical Engineering',
  'Pharmacy',
  'Data Science',
  'Other',
];

function DevOtpHelper({
  email,
  kind = 'verification_otp',
}: {
  email: string;
  kind?: 'verification_otp' | 'password_reset_otp';
}) {
  const [devCode, setDevCode] = useState<string>('');
  const [checked, setChecked] = useState(false);

  async function loadLatestOtp() {
    const outbox = await fetchDevOutbox();
    const match = outbox.find(
      (m) => m.kind === kind && String(m.to).toLowerCase() === email.toLowerCase()
    );
    setDevCode(match?.meta?.otp_code || '');
    setChecked(true);
  }

  return (
    <div className="dev-otp-box">
      <div className="dev-otp-row">
        <span>Local Dev Mail Preview (when Outlook SMTP is unconfigured)</span>
        <button type="button" className="secondary small" onClick={loadLatestOtp}>
          Fetch Latest Code
        </button>
      </div>
      {checked && (
        <small className="muted" style={{ display: 'block', marginTop: 6 }}>
          {devCode
            ? `Latest 6-digit code in local dev outbox: ${devCode}`
            : 'No local dev outbox entry found (Outlook SMTP or AWS Cognito delivery is active).'}
        </small>
      )}
    </div>
  );
}

export function LoginPage({ onAuth }: { onAuth: (u: AuthUser) => void }) {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'admin' ? 'admin' : 'student';
  const [mode, setMode] = useState<'student' | 'admin'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [view, setView] = useState<'login' | 'verify' | 'forgot-request' | 'forgot-confirm'>('login');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const emailPolicy = mode === 'student' && email ? validateOutlookInEmailClient(email) : { ok: true, reason: '' };
  const newPwPolicy = newPassword ? validatePasswordPolicy(newPassword) : { ok: true, reason: '' };

  function resetToLogin(keepEmail = true) {
    setView('login');
    setOtp('');
    setResetCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setError('');
    if (!keepEmail) setEmail('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await loginUser(email, password, mode);
      if (res.verificationRequired) {
        setView('verify');
        setNotice(res.message || `Enter the 6-digit verification code sent to ${res.email}.`);
        setBusy(false);
        return;
      }
      if (res.user) {
        onAuth(res.user);
        nav('/portal');
      }
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyLoginOtp(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await verifyApplicantEmail(email, otp, password);
      if (res.user) {
        onAuth(res.user);
        nav('/portal');
      } else {
        setView('login');
        setNotice('Email verified. Please sign in now.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Invalid 6-digit verification code');
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    setError('');
    setNotice('');
    try {
      const res = await resendVerificationCode(email);
      setNotice(res.message || `A new 6-digit code was sent to ${email}.`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Could not resend verification code');
    }
  }

  async function handleForgotRequest(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await requestPasswordReset(email);
      setNotice(res.message || `A 6-digit password reset code was sent to ${email}.`);
      setView('forgot-confirm');
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Could not start password reset');
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotConfirm(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!newPwPolicy.ok) {
      setError(newPwPolicy.reason);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await confirmPasswordResetCode(email, resetCode, newPassword);
      setPassword('');
      resetToLogin(true);
      setNotice(res.message || 'Password updated successfully. Sign in with your new password.');
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Could not reset password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-stage">
      <div className="hero-glow" aria-hidden="true" />
      <div className="auth-topbar">
        <Link to="/" className="pill-btn ghost">
          <ArrowLeft size={15} /> Back to Showcase
        </Link>
        <PartnerLockup compact />
      </div>

      <section className="auth-panel">
        <div className="mono-eyebrow">ADITYA UNIVERSITY × NVIDIA COE</div>
        <h1>
          {view === 'forgot-request' || view === 'forgot-confirm'
            ? 'Change / Reset Password'
            : mode === 'admin'
            ? 'Admin Command Sign In'
            : 'Student & Faculty Sign In'}
        </h1>
        <p className="muted">
          {view === 'forgot-request' || view === 'forgot-confirm'
            ? 'Verify your institutional email with a 6-digit security code to set a new password.'
            : mode === 'admin'
            ? 'Fixed Administrator access to review programme applications, approve candidates manually, and manage the Centre.'
            : 'Sign in with your verified university Outlook (.in) email (e.g. 25b11aia75@adityauniversity.in) to view your Application ID and live approval status.'}
        </p>

        <div className="mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'student'}
            className={`mode-tab ${mode === 'student' ? 'active' : ''}`}
            onClick={() => {
              setMode('student');
              resetToLogin(true);
              setNotice('');
            }}
          >
            <GraduationCap size={16} /> Student / Faculty Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'admin'}
            className={`mode-tab ${mode === 'admin' ? 'active' : ''}`}
            onClick={() => {
              setMode('admin');
              resetToLogin(true);
              setNotice('');
            }}
          >
            <Shield size={16} /> Admin Login
          </button>
        </div>

        {view === 'login' && (
          <form onSubmit={handleSubmit} className="auth-form">
            <label>
              {mode === 'admin' ? 'Fixed Administrator Email' : 'University Outlook (.in) Email'}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="25b11aia75@adityauniversity.in"
              />
              {mode === 'student' && email && !emailPolicy.ok && (
                <small className="error-msg">{emailPolicy.reason}</small>
              )}
              <small className="muted">
                {mode === 'admin'
                  ? 'Administrator account is fixed; self-creating Admin accounts is disabled.'
                  : 'Only institutional Outlook .in emails are accepted. Gmail & consumer webmail are blocked.'}
              </small>
            </label>
            <label>
              Password
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </label>
            {notice && <p className="success-msg">{notice}</p>}
            {error && <p className="error-msg">{error}</p>}
            <button className="primary wide" disabled={busy || (mode === 'student' && !emailPolicy.ok)}>
              {busy ? 'Signing in...' : mode === 'admin' ? 'Enter Admin Console' : 'Sign In & Check Application'}
              <ArrowUpRight size={15} />
            </button>
            <button
              type="button"
              className="secondary wide"
              onClick={() => {
                setView('forgot-request');
                setError('');
                setNotice('');
              }}
            >
              <LockKeyhole size={14} /> Forgot / Change Password via 6-Digit Code
            </button>
          </form>
        )}

        {view === 'verify' && (
          <form onSubmit={handleVerifyLoginOtp} className="auth-form">
            <div className="info-banner">
              <KeyRound size={17} className="lime-text shrink-0" />
              <div>
                <strong>6-Digit Outlook Email Verification</strong>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  {notice || `Enter the 6-digit password sent to ${email}.`}
                </p>
              </div>
            </div>
            <label>
              6-Digit Verification Code
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit code"
              />
            </label>
            <DevOtpHelper email={email} kind="verification_otp" />
            {error && <p className="error-msg">{error}</p>}
            <button className="primary wide" disabled={busy || otp.length !== 6}>
              {busy ? 'Verifying...' : 'Verify 6-Digit Code & Continue'}
              <ArrowUpRight size={15} />
            </button>
            <button type="button" className="secondary wide" onClick={handleResend}>
              <RefreshCw size={14} /> Resend 6-Digit Code
            </button>
          </form>
        )}

        {view === 'forgot-request' && (
          <form onSubmit={handleForgotRequest} className="auth-form">
            <label>
              Account Email Address
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="25b11aia75@adityauniversity.in"
              />
            </label>
            {notice && <p className="success-msg">{notice}</p>}
            {error && <p className="error-msg">{error}</p>}
            <button className="primary wide" disabled={busy}>
              {busy ? 'Sending Reset Code...' : 'Send 6-Digit Reset Code'}
              <ArrowUpRight size={15} />
            </button>
            <button type="button" className="secondary wide" onClick={() => resetToLogin(true)}>
              Back to Sign In
            </button>
          </form>
        )}

        {view === 'forgot-confirm' && (
          <form onSubmit={handleForgotConfirm} className="auth-form">
            <div className="info-banner">
              <LockKeyhole size={17} className="lime-text shrink-0" />
              <div>
                <strong>6-Digit Password Reset Verification</strong>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  {notice || `Enter the 6-digit code sent to ${email} and choose your new password.`}
                </p>
              </div>
            </div>
            <label>
              6-Digit Reset Code
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit reset code"
              />
            </label>
            <DevOtpHelper email={email} kind="password_reset_otp" />
            <label>
              New Password
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="8+ chars, uppercase, lowercase, number & symbol"
              />
              {newPassword && !newPwPolicy.ok && <small className="error-msg">{newPwPolicy.reason}</small>}
            </label>
            <label>
              Confirm New Password
              <input
                type="password"
                required
                minLength={8}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
            </label>
            {error && <p className="error-msg">{error}</p>}
            <button className="primary wide" disabled={busy || resetCode.length !== 6 || !newPwPolicy.ok}>
              {busy ? 'Updating Password...' : 'Verify Code & Change Password'}
              <ArrowUpRight size={15} />
            </button>
            <button type="button" className="secondary wide" onClick={() => resetToLogin(true)}>
              Back to Sign In
            </button>
          </form>
        )}

        {mode === 'student' && view === 'login' && (
          <div className="auth-foot">
            New Student or Faculty applicant?{' '}
            <Link to="/register">Verify Outlook (.in) &amp; Apply →</Link>
          </div>
        )}
      </section>
    </main>
  );
}

export function RegisterPage({ onAuth }: { onAuth: (u: AuthUser) => void }) {
  const [form, setForm] = useState({
    full_name: '',
    institutional_id: '',
    email: '',
    phone: '',
    department: 'AI & ML',
    role: 'Student',
    academic_year: '3rd Year',
    designation: '',
    programme_track: PROGRAMME_TRACKS[0],
    area_of_interest: '',
    technical_skills: '',
    password: '',
  });
  const [step, setStep] = useState<'form' | 'verify' | 'submitted'>('form');
  const [otp, setOtp] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<ProgrammeApplication | null>(null);
  const [verifiedUser, setVerifiedUser] = useState<AuthUser | null>(null);
  const nav = useNavigate();

  const emailCheck = form.email ? validateOutlookInEmailClient(form.email) : { ok: true, reason: '' };

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!emailCheck.ok) {
      setError(emailCheck.reason);
      return;
    }
    setBusy(true);
    try {
      const payload = {
        ...form,
        email: form.email.trim().toLowerCase(),
        academic_year: form.role === 'Student' ? form.academic_year : undefined,
        designation: form.role !== 'Student' ? form.designation || form.role : undefined,
      };
      const res = await registerApplicant(payload);
      setNotice(res.message || `6-digit verification code sent to ${payload.email}.`);
      setStep('verify');
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Could not start registration');
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await verifyApplicantEmail(form.email, otp, form.password);
      if (res.application) {
        setSubmittedApp(res.application);
      }
      if (res.user) {
        setVerifiedUser(res.user);
      }
      setStep('submitted');
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Invalid 6-digit verification code');
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    setError('');
    try {
      const res = await resendVerificationCode(form.email);
      setNotice(res.message || `A new 6-digit verification code was sent to ${form.email}.`);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Could not resend code');
    }
  }

  return (
    <main className="auth-stage">
      <div className="hero-glow" aria-hidden="true" />
      <div className="auth-topbar">
        <Link to="/" className="pill-btn ghost">
          <ArrowLeft size={15} /> Back to Showcase
        </Link>
        <PartnerLockup compact />
      </div>

      <section className="auth-panel register-panel">
        <div className="mono-eyebrow">PROGRAMME ENTRY · OUTLOOK (.IN) VERIFICATION</div>
        <h1>
          {step === 'form'
            ? 'Apply for NVIDIA CoE Programme Entry'
            : step === 'verify'
            ? 'Verify Your University Outlook Email'
            : 'Application Completed & Tracked'}
        </h1>
        <p className="muted">
          {step === 'form'
            ? 'Students and Faculty must register with a verified university Outlook (.in) email (e.g. 25b11aia75@adityauniversity.in). Gmail and public webmail are rejected.'
            : step === 'verify'
            ? `Enter the 6-digit AWS Amplify / institutional verification password sent to ${form.email}.`
            : 'Your application confirmation email with your Application ID has been sent. Track Admin review and manual approval below.'}
        </p>

        {step === 'form' && (
          <form onSubmit={handleRegister} className="form-grid auth-form">
            <label>
              Full Name
              <input
                required
                minLength={2}
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g., Sashank Reddy Sathi"
              />
            </label>
            <label>
              Roll Number / Faculty ID
              <input
                required
                minLength={2}
                value={form.institutional_id}
                onChange={(e) => setForm({ ...form, institutional_id: e.target.value })}
                placeholder="e.g., 25B11AIA75 or FAC001"
              />
            </label>
            <label>
              University Outlook (.in) Email
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="25b11aia75@adityauniversity.in"
              />
              {form.email && !emailCheck.ok && <small className="error-msg">{emailCheck.reason}</small>}
              <small className="muted">Only Outlook (.in) university mail is accepted.</small>
            </label>
            <label>
              Phone Number
              <input
                required
                minLength={10}
                maxLength={20}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="10-digit mobile number"
              />
            </label>
            <label>
              Department
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Role
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="Student">Student</option>
                <option value="Faculty">Faculty</option>
                <option value="Research Scholar">Research Scholar</option>
              </select>
            </label>
            <label className="full">
              Programme Track
              <select
                value={form.programme_track}
                onChange={(e) => setForm({ ...form, programme_track: e.target.value })}
              >
                {PROGRAMME_TRACKS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            {form.role === 'Student' ? (
              <label>
                Academic Year
                <select
                  value={form.academic_year}
                  onChange={(e) => setForm({ ...form, academic_year: e.target.value })}
                >
                  <option>1st Year</option>
                  <option>2nd Year</option>
                  <option>3rd Year</option>
                  <option>4th Year</option>
                  <option>PG / M.Tech / MCA</option>
                </select>
              </label>
            ) : (
              <label>
                Designation
                <input
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  placeholder="Assistant Professor / PhD Scholar"
                />
              </label>
            )}
            <label>
              Password (min 8 characters)
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Create a strong password"
              />
            </label>
            <label className="full">
              AI / Research Area of Interest (optional)
              <input
                value={form.area_of_interest}
                onChange={(e) => setForm({ ...form, area_of_interest: e.target.value })}
                placeholder="Generative AI, LLMs, Computer Vision, CUDA, Healthcare AI"
              />
            </label>
            <label className="full">
              Technical Skills (optional)
              <input
                value={form.technical_skills}
                onChange={(e) => setForm({ ...form, technical_skills: e.target.value })}
                placeholder="Python, PyTorch, TensorFlow, CUDA, Docker"
              />
            </label>

            {error && <p className="error-msg full">{error}</p>}

            <div className="full">
              <button className="primary wide" disabled={busy || !emailCheck.ok}>
                {busy ? 'Sending 6-Digit Verification Code...' : 'Send 6-Digit Outlook Verification Code'}
                <ArrowUpRight size={15} />
              </button>
            </div>
          </form>
        )}

        {step === 'verify' && (
          <form onSubmit={handleVerifyOtp} className="auth-form">
            <div className="info-banner">
              <MailCheck size={18} className="lime-text shrink-0" />
              <div>
                <strong>Check your Outlook inbox ({form.email})</strong>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  {notice || 'Enter the 6-digit password from AWS Amplify / Aditya University CoE to verify your email and receive your Application ID.'}
                </p>
              </div>
            </div>

            <label>
              6-Digit Verification Code
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="e.g., 482910"
              />
            </label>

            <DevOtpHelper email={form.email} />

            {error && <p className="error-msg">{error}</p>}

            <div className="row-actions" style={{ marginTop: 4 }}>
              <button className="primary wide" disabled={busy || otp.length !== 6}>
                {busy ? 'Verifying & Submitting Application...' : 'Verify 6-Digit Code & Submit Application'}
                <ArrowUpRight size={15} />
              </button>
              <button type="button" className="secondary" onClick={handleResend}>
                <RefreshCw size={14} /> Resend Code
              </button>
            </div>
          </form>
        )}

        {step === 'submitted' && (
          <div style={{ marginTop: 20, display: 'grid', gap: 18 }}>
            <div className="info-banner">
              <MailCheck size={18} className="lime-text shrink-0" />
              <div>
                <strong>Confirmation Email Sent to {form.email}</strong>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  Your application has been successfully completed and is now tracked under ID{' '}
                  <code>{submittedApp?.application_id}</code>. Once the Admin reviews and manually approves your application, you will receive your official programme registration proof email.
                </p>
              </div>
            </div>

            {submittedApp && <ApplicationTracker app={submittedApp} />}

            <div className="row-actions">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  if (verifiedUser) {
                    onAuth(verifiedUser);
                    nav('/portal');
                  } else {
                    nav('/login');
                  }
                }}
              >
                Open Application Tracker Dashboard <ArrowUpRight size={15} />
              </button>
              <Link to={`/track?ref=${encodeURIComponent(submittedApp?.application_id || '')}`} className="secondary">
                Shareable Tracking Link
              </Link>
            </div>
          </div>
        )}

        {step !== 'submitted' && (
          <div className="auth-foot">
            Already verified &amp; applied? <Link to="/login">Sign in to check tracking →</Link>
          </div>
        )}
      </section>
    </main>
  );
}
