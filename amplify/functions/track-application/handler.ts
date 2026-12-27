import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime';
import { env } from '$amplify/env/track-application';
import type { Schema } from '../../data/resource';
import { formatApplicationPayload } from '../shared/appPayload';

type Handler = Schema['trackProgrammeApplication']['functionHandler'];

let configured = false;
async function ensureDataClient() {
  if (!configured) {
    const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env);
    Amplify.configure(resourceConfig, libraryOptions);
    configured = true;
  }
  return generateClient<Schema>({ authMode: 'iam' });
}

export const handler: Handler = async (event) => {
  const rawRef = (event.arguments.ref || '').trim();
  if (!rawRef) {
    throw new Error('Enter an Application ID (e.g. APP-2026-0001) or Outlook .in email.');
  }

  const client = await ensureDataClient();
  const isEmail = rawRef.includes('@');

  const { data: matches } = isEmail
    ? await client.models.ProgrammeApplication.listApplicationsByEmail({
        email: rawRef.toLowerCase(),
      })
    : await client.models.ProgrammeApplication.listApplicationByApplicationId({
        applicationId: rawRef.toUpperCase(),
      });

  if (!matches || matches.length === 0) {
    throw new Error('No application found for this reference ID or Outlook email.');
  }

  const app = matches[0];
  const { data: timeline } = await client.models.ApplicationTimelineEvent.listTimelineByApplicationId({
    applicationId: app.applicationId,
  });

  return formatApplicationPayload(app, timeline || [], { publicMasked: true });
};
