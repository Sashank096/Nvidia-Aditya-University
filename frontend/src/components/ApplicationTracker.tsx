import { CheckCircle2, Clock, CircleAlert, Loader2, MailCheck } from 'lucide-react';
import type { ProgrammeApplication, TrackingStep } from '../types/coe';

const DEFAULT_STEPS: TrackingStep[] = [
  {
    key: 'EMAIL_VERIFIED',
    label: 'Email Verified & Submitted',
    description: 'Outlook (.in) email verified via 6-digit password and application submitted.',
    state: 'done',
  },
  {
    key: 'RECEIVED_BY_ADMIN',
    label: 'Admin Has Received Your Application',
    description: 'Application queued in the NVIDIA CoE Admin console.',
    state: 'active',
  },
  {
    key: 'ON_PROCESS',
    label: 'On Process · Coordinator Review',
    description: 'Coordinator reviews your institutional details and programme track.',
    state: 'pending',
  },
  {
    key: 'DECISION',
    label: 'Final Admin Approval',
    description: 'Official approval email sent as proof of programme registration.',
    state: 'pending',
  },
];

function StepIcon({ state }: { state: TrackingStep['state'] }) {
  if (state === 'done') return <CheckCircle2 size={18} className="lime-text" />;
  if (state === 'active') return <Loader2 size={18} className="lime-text spin-slow" />;
  if (state === 'rejected') return <CircleAlert size={18} style={{ color: '#f87171' }} />;
  return <Clock size={18} className="muted" />;
}

export default function ApplicationTracker({
  app,
  compact = false,
}: {
  app: ProgrammeApplication;
  compact?: boolean;
}) {
  const steps = app.steps && app.steps.length > 0 ? app.steps : DEFAULT_STEPS;
  const approved = app.status === 'Approved';

  return (
    <div className={`tracker-card ${approved ? 'is-approved' : ''}`}>
      <div className="tracker-header">
        <div>
          <div className="mono-tag">APPLICATION ID · {app.application_id || app.reference}</div>
          <h3 style={{ margin: '6px 0 4px' }}>{app.title || app.programme_track || 'NVIDIA CoE Programme'}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {app.status_summary || app.remarks}
          </p>
        </div>
        <span className={`status-pill-strong ${approved ? 'approved' : app.status === 'Rejected' ? 'rejected' : 'pending'}`}>
          {app.status}
        </span>
      </div>

      {!compact && (
        <div className="tracker-meta-grid">
          {app.full_name && (
            <div>
              <small>Applicant</small>
              <strong>{app.full_name}</strong>
            </div>
          )}
          {app.institutional_id && (
            <div>
              <small>Institutional ID</small>
              <strong>{app.institutional_id}</strong>
            </div>
          )}
          {app.email && (
            <div>
              <small>Outlook (.in) Email</small>
              <strong>{app.email}</strong>
            </div>
          )}
          {(app.department || app.role) && (
            <div>
              <small>Department &amp; Role</small>
              <strong>
                {app.role || 'Member'} {app.department ? `· ${app.department}` : ''}
              </strong>
            </div>
          )}
        </div>
      )}

      <div className="tracker-steps" aria-label="Application progress stages">
        {steps.map((step, idx) => (
          <div key={step.key || idx} className={`tracker-step step-${step.state}`}>
            <div className="tracker-step-icon">
              <StepIcon state={step.state} />
            </div>
            <div className="tracker-step-body">
              <div className="tracker-step-head">
                <strong>{step.label}</strong>
                {step.timestamp && (
                  <span className="mono-small">{String(step.timestamp).slice(0, 16).replace('T', ' ')}</span>
                )}
              </div>
              <p className="muted">{step.description}</p>
            </div>
          </div>
        ))}
      </div>

      {approved && (
        <div className="proof-banner">
          <MailCheck size={18} className="lime-text shrink-0" />
          <div>
            <strong>Official Proof of Programme Registration</strong>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              Your programme registration ({app.application_id || app.reference}) has been manually approved by the Administrator. Your approval confirmation email and this verified record serve as official proof of entry into the NVIDIA Centre of Excellence programme.
            </p>
          </div>
        </div>
      )}

      {!compact && app.timeline && app.timeline.length > 0 && (
        <div className="tracker-history">
          <div className="mono-tag" style={{ marginBottom: 8 }}>AUDIT &amp; REVIEW TIMELINE</div>
          {app.timeline.map((ev, i) => (
            <div key={ev.id || i} className="tracker-history-row">
              <span className="mono-small">
                {(ev.created_at || ev.createdAt || '').slice(0, 16).replace('T', ' ')}
              </span>
              <strong>{ev.stage_title || ev.stageTitle}</strong>
              <span className="muted">{ev.description}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
