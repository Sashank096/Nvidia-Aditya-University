import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'nvidiaCoeMedia',
  access: (allow) => ({
    'public/*': [
      allow.guest.to(['read']),
      allow.authenticated.to(['read']),
      allow.groups(['Admin']).to(['read', 'write', 'delete']),
    ],
  }),
});
