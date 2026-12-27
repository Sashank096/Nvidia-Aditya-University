import { buildMeaningfulSteps, maskEmail, STATUS_DISPLAY, type TimelineLike } from './tracking';

export function formatApplicationPayload(
  app: {
    applicationId: string;
    fullName: string;
    institutionalId: string;
    email: string;
    department: string;
    role: string;
    academicYear?: string | null;
    designation?: string | null;
    programmeTrack?: string | null;
    emailVerified?: boolean | null;
    status: string;
    adminRemarks?: string | null;
    confirmationEmailSent?: boolean | null;
    approvalEmailSent?: boolean | null;
    reviewedAt?: string | null;
    createdAt?: string | null;
  },
  timeline: TimelineLike[],
  options?: {
    publicMasked?: boolean;
    emailSent?: boolean;
    emailProvider?: string;
  }
) {
  const masked = Boolean(options?.publicMasked);
  const meta = STATUS_DISPLAY[app.status] || { label: app.status, summary: app.adminRemarks || app.status };
  const sortedTimeline = [...timeline].sort((a, b) =>
    String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
  );
  const steps = buildMeaningfulSteps(
    app.status,
    app.adminRemarks,
    app.createdAt,
    app.reviewedAt,
    sortedTimeline
  );

  return {
    applicationId: app.applicationId,
    reference: app.applicationId,
    kind: 'Programme Entry Registration',
    title: app.programmeTrack || 'NVIDIA CoE DGX B200 Programme',
    fullName: app.fullName,
    institutionalId: app.institutionalId,
    email: masked ? maskEmail(app.email) : app.email,
    department: app.department,
    role: app.role,
    academicYear: app.academicYear || null,
    designation: app.designation || null,
    programmeTrack: app.programmeTrack || 'NVIDIA CoE DGX B200 Programme',
    emailVerified: Boolean(app.emailVerified ?? true),
    status: app.status,
    statusLabel: meta.label,
    statusSummary: meta.summary,
    adminRemarks: app.adminRemarks || meta.summary,
    confirmationEmailSent: Boolean(app.confirmationEmailSent),
    approvalEmailSent: Boolean(app.approvalEmailSent),
    reviewedAt: app.reviewedAt || null,
    createdAt: app.createdAt || null,
    stepsJson: JSON.stringify(steps),
    timelineJson: JSON.stringify(
      sortedTimeline.map((t) => ({
        ...t,
        actorEmail: masked && t.actorEmail ? maskEmail(t.actorEmail) : t.actorEmail,
      }))
    ),
    emailSent: options?.emailSent ?? Boolean(app.confirmationEmailSent),
    emailProvider: options?.emailProvider ?? null,
  };
}
