import { defineAuth } from '@aws-amplify/backend';
import { preSignUp } from './pre-sign-up/resource';
import { customMessage } from './custom-message/resource';

export const auth = defineAuth({
  loginWith: {
    email: {
      verificationEmailStyle: 'CODE',
      verificationEmailSubject: 'NVIDIA CoE × Aditya University — Verify Your Outlook (.in) Email',
      verificationEmailBody: (createCode) =>
        `Your 6-digit verification code for NVIDIA CoE × Aditya University is: ${createCode()}`,
    },
  },
  userAttributes: {
    fullname: {
      mutable: true,
      required: false,
    },
    'custom:institutional_id': {
      dataType: 'String',
      mutable: true,
    },
    'custom:phone': {
      dataType: 'String',
      mutable: true,
    },
    'custom:department': {
      dataType: 'String',
      mutable: true,
    },
    'custom:role': {
      dataType: 'String',
      mutable: true,
    },
    'custom:academic_year': {
      dataType: 'String',
      mutable: true,
    },
    'custom:designation': {
      dataType: 'String',
      mutable: true,
    },
    'custom:programme_track': {
      dataType: 'String',
      mutable: true,
    },
    'custom:area_of_interest': {
      dataType: 'String',
      mutable: true,
    },
    'custom:technical_skills': {
      dataType: 'String',
      mutable: true,
    },
  },
  groups: ['Admin', 'Student', 'Faculty', 'ResearchScholar'],
  triggers: {
    preSignUp,
    customMessage,
  },
});
