import crypto from 'node:crypto';
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime';
import { env } from '$amplify/env/submit-application';
import type { Schema } from '../../data/resource';
import { validateOutlookInEmail } from '../shared/emailPolicy';
import { sendApplicationSubmittedEmail } from '../shared/mailer';
import { formatApplicationPayload } from '../shared/appPayload';

type Handler = Schema['submitProgrammeApplication']['functionHandler'];

let configured = false;
async function ensureDataClient() {
  if (!configured) {
    const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env);
    Amplify.configure(resourceConfig, libraryOptions);
    configured = true;
  }
  return generateClient<Schema>({ authMode: 'iam' });
}

async function generateUniqueApplicationId(client: ReturnType<typeof generateClient<Schema>>) {
  const year = new Date().getUTCFullYear();
  const { data: existing } = await client.models.ProgrammeApplication.list({ limit: 1000 });
  let seq = (existing?.length || 0) + 1;
  for (let i = 0; i < 8; i++) {
    const candidate = `APP-${year}-${String(seq + i).padStart(4, '0')}`;
    const { data: found } = await client.models.ProgrammeApplication.listApplicationByApplicationId({
      applicationId: candidate,
    });
    if (!found || found.length === 0) {
      return candidate;
    }
  }
  return `APP-${year}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export const handler: Handler = async (event) => {
  const identity = event.identity as any;
  const sub = String(identity?.sub || '');
  const email = String(identity?.claims?.email || '').trim().toLowerCase();

  if (!sub || !email) {
    throw new Error('Authenticated Cognito user with verified email is required.');
  }

  const policy = await validateOutlookInEmail(email);
  if (!policy.ok) {
    throw new Error(policy.reason);
  }

  const client = await ensureDataClient();
  const { data: existingApps } = await client.models.ProgrammeApplication.listApplicationsByEmail({
    email,
  });

  if (existingApps && existingApps.length > 0) {
    const existing = existingApps[0];
    const { data: timeline } = await client.models.ApplicationTimelineEvent.listTimelineByApplicationId({
      applicationId: existing.applicationId,
    });
    return formatApplicationPayload(existing, timeline || [], {
      emailSent: Boolean(existing.confirmationEmailSent),
    });
  }

  const args = event.arguments;
  const applicantRole = args.role.trim();
  if (!['Student', 'Faculty', 'Research Scholar'].includes(applicantRole)) {
    throw new Error('Programme entry applications are limited to Student, Faculty, or Research Scholar roles.');
  }
  const applicationId = await generateUniqueApplicationId(client);
  const programmeTrack = (args.programmeTrack || 'NVIDIA CoE DGX B200 Programme').trim();

  const { data: createdApp, errors } = await client.models.ProgrammeApplication.create({
    applicationId,
    applicantSub: sub,
    fullName: args.fullName.trim(),
    institutionalId: args.institutionalId.trim().toUpperCase(),
    email,
    phone: args.phone.trim(),
    department: args.department.trim(),
    role: applicantRole,
    academicYear: args.academicYear || undefined,
    designation: args.designation || undefined,
    programmeTrack,
    areaOfInterest: args.areaOfInterest || undefined,
    technicalSkills: args.technicalSkills || undefined,
    emailVerified: true,
    status: 'RECEIVED_BY_ADMIN',
    confirmationEmailSent: false,
    approvalEmailSent: false,
  });

  if (errors?.length || !createdApp) {
    throw new Error(errors?.[0]?.message || 'Could not create programme application.');
  }

  const { data: ev1 } = await client.models.ApplicationTimelineEvent.create({
    applicationId,
    applicantSub: sub,
    stageKey: 'EMAIL_VERIFIED',
    stageTitle: 'Application Submitted & Outlook Email Verified',
    description: `Outlook (.in) email ${email} verified via 6-digit AWS Amplify code and programme application submitted.`,
    actorEmail: email,
  });

  const { data: ev2 } = await client.models.ApplicationTimelineEvent.create({
    applicationId,
    applicantSub: sub,
    stageKey: 'RECEIVED_BY_ADMIN',
    stageTitle: 'Admin Has Received Your Application',
    description: `Application ${applicationId} entered the NVIDIA CoE Administrator manual approval queue.`,
    actorEmail: 'system@adityauniversity.in',
  });

  const mailRes = await sendApplicationSubmittedEmail({
    applicationId,
    fullName: createdApp.fullName,
    institutionalId: createdApp.institutionalId,
    email,
    department: createdApp.department,
    role: createdApp.role,
    programmeTrack,
  });

  if (mailRes.sent) {
    await client.models.ProgrammeApplication.update({
      id: createdApp.id,
      confirmationEmailSent: true,
    });
  }

  await client.models.Notification.create({
    userSub: sub,
    title: `Application Submitted — ${applicationId}`,
    message: `Your NVIDIA CoE programme application (${applicationId}) is complete and queued for manual Admin approval.`,
    isRead: false,
  });

  return formatApplicationPayload(
    { ...createdApp, confirmationEmailSent: mailRes.sent },
    [ev1, ev2].filter(Boolean) as any[],
    { emailSent: mailRes.sent, emailProvider: mailRes.provider }
  );
};
