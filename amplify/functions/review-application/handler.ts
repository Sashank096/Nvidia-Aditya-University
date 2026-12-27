import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime';
import { env } from '$amplify/env/review-application';
import type { Schema } from '../../data/resource';
import { sendApplicationStatusEmail } from '../shared/mailer';
import { formatApplicationPayload } from '../shared/appPayload';
import { APPLICATION_STATUS_VALUES, STATUS_DISPLAY } from '../shared/tracking';

type Handler = Schema['reviewProgrammeApplication']['functionHandler'];

let configured = false;
async function ensureDataClient() {
  if (!configured) {
    const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env);
    Amplify.configure(resourceConfig, libraryOptions);
    configured = true;
  }
  return generateClient<Schema>({ authMode: 'iam' });
}

const STAGE_META: Record<string, { title: string; fallback: string }> = {
  RECEIVED_BY_ADMIN: {
    title: 'Admin Has Received Your Application',
    fallback: 'Application confirmed in Administrator review queue.',
  },
  UNDER_REVIEW: {
    title: 'Application Under Coordinator Review',
    fallback: 'Coordinator is reviewing your academic details.',
  },
  ON_PROCESS: {
    title: 'Application On Process',
    fallback: 'Your application is currently on process for NVIDIA CoE entry.',
  },
  APPROVED: {
    title: 'Programme Registration Approved',
    fallback: 'Manually approved by Admin. Official proof of programme registration emailed.',
  },
  REJECTED: {
    title: 'Application Not Approved',
    fallback: 'Application was declined by the Administrator.',
  },
};

export const handler: Handler = async (event) => {
  const identity = event.identity as any;
  const groups: string[] = identity?.groups || [];
  if (!groups.includes('Admin')) {
    throw new Error('Only Administrators in the Admin group can review programme applications.');
  }

  const applicationId = event.arguments.applicationId.trim().toUpperCase();
  const status = event.arguments.status.trim().toUpperCase();
  const remarks = (event.arguments.remarks || '').trim();
  const actorEmail = String(identity?.claims?.email || 'admin@aditya.ac.in');

  if (!APPLICATION_STATUS_VALUES.includes(status as any)) {
    throw new Error(`Invalid status. Must be one of: ${APPLICATION_STATUS_VALUES.join(', ')}`);
  }

  const client = await ensureDataClient();
  const { data: found } = await client.models.ProgrammeApplication.listApplicationByApplicationId({
    applicationId,
  });

  if (!found || found.length === 0) {
    throw new Error(`Application ${applicationId} not found.`);
  }

  const existing = found[0];
  const reviewedAt = new Date().toISOString();

  const { data: updated, errors } = await client.models.ProgrammeApplication.update({
    id: existing.id,
    status,
    adminRemarks: remarks || existing.adminRemarks || undefined,
    reviewedBy: actorEmail,
    reviewedAt,
  });

  if (errors?.length || !updated) {
    throw new Error(errors?.[0]?.message || 'Could not update programme application.');
  }

  const meta = STAGE_META[status];
  await client.models.ApplicationTimelineEvent.create({
    applicationId,
    applicantSub: existing.applicantSub,
    stageKey: status,
    stageTitle: meta.title,
    description: remarks || meta.fallback,
    actorEmail,
  });

  await client.models.Notification.create({
    userSub: existing.applicantSub,
    title: `Application ${applicationId}: ${STATUS_DISPLAY[status]?.label || status}`,
    message: remarks || meta.fallback,
    isRead: false,
  });

  const mailRes = await sendApplicationStatusEmail(
    {
      applicationId,
      fullName: updated.fullName,
      institutionalId: updated.institutionalId,
      email: updated.email,
      department: updated.department,
      role: updated.role,
      programmeTrack: updated.programmeTrack || 'NVIDIA CoE DGX B200 Programme',
      statusLabel: STATUS_DISPLAY[status]?.label || status,
      reviewedAt,
    },
    status,
    remarks
  );

  if (status === 'APPROVED' && mailRes.sent) {
    await client.models.ProgrammeApplication.update({
      id: updated.id,
      approvalEmailSent: true,
    });
  }

  const { data: timeline } = await client.models.ApplicationTimelineEvent.listTimelineByApplicationId({
    applicationId,
  });

  return formatApplicationPayload(
    { ...updated, approvalEmailSent: status === 'APPROVED' ? mailRes.sent : updated.approvalEmailSent },
    timeline || [],
    { emailSent: mailRes.sent, emailProvider: mailRes.provider }
  );
};
