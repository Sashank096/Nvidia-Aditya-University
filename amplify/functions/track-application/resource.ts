import { defineFunction } from '@aws-amplify/backend';

export const trackApplicationFn = defineFunction({
  name: 'track-application',
  resourceGroupName: 'data',
  timeoutSeconds: 15,
});
