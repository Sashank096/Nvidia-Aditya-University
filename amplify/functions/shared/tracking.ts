export const APPLICATION_STATUS_VALUES = [
  'RECEIVED_BY_ADMIN',
  'UNDER_REVIEW',
  'ON_PROCESS',
  'APPROVED',
  'REJECTED',
] as const;

export type ApplicationStatusCode = (typeof APPLICATION_STATUS_VALUES)[number];

export const STATUS_DISPLAY: Record<string, { label: string; summary: string }> = {
  RECEIVED_BY_ADMIN: {
    label: 'Received by Admin',
    summary: 'Admin has received your application and placed it in the manual verification queue.',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    summary: 'Your application is currently under review by the NVIDIA CoE coordinator.',
  },
  ON_PROCESS: {
    label: 'On Process',
    summary: 'Your application is on process — verifying eligibility and preparing programme allocation.',
  },
  APPROVED: {
    label: 'Approved',
    summary: 'Your programme registration is approved! Your approval email serves as proof of programme registration.',
  },
  REJECTED: {
    label: 'Rejected',
    summary: 'Your application was not approved. Please check coordinator remarks.',
  },
};

export interface TimelineLike {
  stageKey: string;
  stageTitle: string;
  description: string;
  actorEmail?: string | null;
  createdAt?: string | null;
}

export function maskEmail(email: string): string {
  if (!email || !email.includes('@')) return '***';
  const [local, domain] = email.split('@', 2);
  const prefix = local.length > 3 ? local.slice(0, 3) : local.slice(0, 1);
  return `${prefix}***@${domain}`;
}

export function buildMeaningfulSteps(
  status: string,
  adminRemarks: string | null | undefined,
  createdAt: string | null | undefined,
  reviewedAt: string | null | undefined,
  timeline: TimelineLike[]
) {
  const byKey = new Map(timeline.map((t) => [t.stageKey, t]));
  const inProcess = status === 'UNDER_REVIEW' || status === 'ON_PROCESS';
  const decided = status === 'APPROVED' || status === 'REJECTED';
  const processEv = byKey.get('ON_PROCESS') || byKey.get('UNDER_REVIEW');
  const decisionEv = byKey.get('APPROVED') || byKey.get('REJECTED');

  return [
    {
      key: 'EMAIL_VERIFIED',
      label: 'Email Verified & Submitted',
      description: 'Outlook (.in) email verified via 6-digit AWS Amplify code and application registered.',
      state: 'done',
      timestamp: byKey.get('EMAIL_VERIFIED')?.createdAt || createdAt || null,
    },
    {
      key: 'RECEIVED_BY_ADMIN',
      label: 'Admin Has Received Your Application',
      description: 'Your application has arrived in the NVIDIA CoE Admin console for manual verification.',
      state: inProcess || decided ? 'done' : 'active',
      timestamp: byKey.get('RECEIVED_BY_ADMIN')?.createdAt || createdAt || null,
    },
    {
      key: 'ON_PROCESS',
      label: 'On Process · Coordinator Review',
      description:
        processEv?.description ||
        'Coordinator is reviewing your roll/faculty ID, department, and programme eligibility.',
      state: decided ? 'done' : inProcess ? 'active' : 'pending',
      timestamp: processEv?.createdAt || null,
    },
    {
      key: 'DECISION',
      label:
        status === 'APPROVED'
          ? 'Programme Registration Approved'
          : status === 'REJECTED'
          ? 'Application Not Approved'
          : 'Final Admin Approval',
      description:
        status === 'APPROVED'
          ? 'Approved! Official proof of programme registration has been sent to your Outlook email.'
          : status === 'REJECTED'
          ? adminRemarks || 'Application was declined by the administrator.'
          : 'Awaiting final manual Admin approval. Approval email serves as programme entry proof.',
      state: status === 'APPROVED' ? 'done' : status === 'REJECTED' ? 'rejected' : 'pending',
      timestamp: decisionEv?.createdAt || reviewedAt || null,
    },
  ];
}
