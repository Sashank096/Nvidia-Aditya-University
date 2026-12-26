import { FormEvent, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Shield, GraduationCap } from 'lucide-react';
import api from '../services/api';
import { PartnerLockup } from '../components/BrandLogos';

export type AuthUser = {
  id: number;
  full_name: string;
  institutional_id: string;
  email: string;
  phone: string;
  department: string;
  role: string;
  academic_year?: string;
  designation?: string;
  area_of_interest?: string;
  technical_skills?: string;
};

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

export function LoginPage({ onAuth }: { onAuth: (u: AuthUser) => void }) {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'admin' ? 'admin' : 'student';
  const [mode, setMode] = useState<'student' | 'admin'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      const user: AuthUser = res.data.user;
      if (mode === 'admin' && user.role !== 'Admin') {
        setError('This account is registered as a Student/Academic member. Switch to Student Login or sign in with an Admin account.');
        setBusy(false);
        return;
      }
      localStorage.setItem('coe_token', res.data.access_token);
      onAuth(user);
      nav('/portal');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Invalid email or password');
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
        <h1>{mode === 'admin' ? 'Admin Command Sign In' : 'Student & Scholar Sign In'}</h1>
        <p className="muted">
          {mode === 'admin'
            ? 'Manage GPU allocations, student registrations, workshops, and Centre video uploads.'
            : 'Access DGX B200 GPU requests, project submissions, workshops, and Centre videos.'}
        </p>

        <div className="mode-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'student'}
            className={`mode-tab ${mode === 'student' ? 'active' : ''}`}
            onClick={() => { setMode('student'); setError(''); }}
          >
            <GraduationCap size={16} /> Student / Faculty Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'admin'}
            className={`mode-tab ${mode === 'admin' ? 'active' : ''}`}
            onClick={() => { setMode('admin'); setError(''); }}
          >
            <Shield size={16} /> Admin Login
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label>
            Institutional Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode === 'admin' ? 'admin@aditya.ac.in' : 'rollnumber@adityauniversity.in'}
            />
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
          {error && <p className="error-msg">{error}</p>}
          <button className="primary wide" disabled={busy}>
            {busy ? 'Signing in...' : mode === 'admin' ? 'Enter Admin Console' : 'Enter Student Workspace'}
            <ArrowUpRight size={15} />
          </button>
        </form>

        {mode === 'student' && (
          <div className="auth-foot">
            New Aditya University student or scholar?{' '}
            <Link to="/register">Create your Student account →</Link>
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
    area_of_interest: '',
    technical_skills: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const payload = {
        ...form,
        academic_year: form.role === 'Student' ? form.academic_year : undefined,
        designation: form.role !== 'Student' ? form.designation || form.role : undefined,
      };
      const res = await api.post('/auth/register', payload);
      if (res.data.access_token) {
        localStorage.setItem('coe_token', res.data.access_token);
        onAuth(res.data.user);
        nav('/portal');
      } else {
        setNotice(res.data.message || 'Account registered and awaiting administrator approval.');
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Could not complete registration');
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

      <section className="auth-panel register-panel">
        <div className="mono-eyebrow">STUDENT & ACADEMIC ONBOARDING</div>
        <h1>Join NVIDIA CoE × Aditya University</h1>
        <p className="muted">
          Register with your university roll number and institutional email to submit projects, enroll in workshops, and request DGX B200 GPU time.
        </p>

        <form onSubmit={handleSubmit} className="form-grid auth-form">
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
            Roll Number / Institutional ID
            <input
              required
              minLength={2}
              value={form.institutional_id}
              onChange={(e) => setForm({ ...form, institutional_id: e.target.value })}
              placeholder="e.g., 25B11AI075"
            />
          </label>
          <label>
            Institutional Email
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="rollnumber@adityauniversity.in"
            />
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
                <option key={d} value={d}>{d}</option>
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
              <option value="Research Scholar">Research Scholar</option>
              <option value="Faculty">Faculty</option>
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
          {notice && <p className="success-msg full">{notice}</p>}

          <div className="full">
            <button className="primary wide" disabled={busy}>
              {busy ? 'Creating account...' : 'Create Account & Enter Portal'}
              <ArrowUpRight size={15} />
            </button>
          </div>
        </form>

        <div className="auth-foot">
          Already registered? <Link to="/login">Sign in here →</Link>
        </div>
      </section>
    </main>
  );
}
