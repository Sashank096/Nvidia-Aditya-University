import { FormEvent, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import { PartnerLockup } from '../components/BrandLogos';
import ApplicationTracker from '../components/ApplicationTracker';
import { trackApplication } from '../services/coeService';
import type { ProgrammeApplication } from '../types/coe';

export default function TrackPage() {
  const [params, setParams] = useSearchParams();
  const initialRef = params.get('ref') || '';
  const [query, setQuery] = useState(initialRef);
  const [result, setResult] = useState<ProgrammeApplication | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function runLookup(target: string) {
    const cleaned = target.trim();
    if (!cleaned) return;
    setError('');
    setBusy(true);
    try {
      const data = await trackApplication(cleaned);
      setResult(data);
    } catch (err: any) {
      setResult(null);
      setError(err?.response?.data?.detail || err?.message || 'Application not found');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (initialRef) {
      runLookup(initialRef);
    }
  }, [initialRef]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setParams({ ref: query.trim() });
    runLookup(query);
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
        <div className="mono-eyebrow">LIVE PROGRAMME TRACKING</div>
        <h1>Track Your NVIDIA CoE Application</h1>
        <p className="muted">
          Enter your Application ID (e.g. <code>APP-2026-0001</code>), university Outlook (<code>.in</code>) email, or reference ID (<code>GPU-1</code> / <code>PRJ-1</code>).
        </p>

        <form onSubmit={onSubmit} className="track-row" style={{ marginTop: 18 }}>
          <input
            required
            placeholder="e.g. APP-2026-0001 or 25b11aia75@adityauniversity.in"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="primary" type="submit" disabled={busy}>
            <Search size={15} /> {busy ? 'Checking...' : 'Track'}
          </button>
        </form>

        {error && (
          <p className="error-msg" style={{ marginTop: 12 }}>
            {error}
          </p>
        )}

        {result && (
          <div style={{ marginTop: 22 }}>
            <ApplicationTracker app={result} />
          </div>
        )}
      </section>
    </main>
  );
}
