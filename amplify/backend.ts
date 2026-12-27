import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';

const backend = defineBackend({
  auth,
  data,
  storage,
});

backend.stack.tags.setTag('Application', 'nvidia-aditya-university');
backend.stack.tags.setTag('Institution', 'AdityaUniversity');
