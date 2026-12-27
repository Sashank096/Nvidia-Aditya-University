import type { PreSignUpTriggerHandler } from 'aws-lambda';
import { validateOutlookInEmail } from '../../functions/shared/emailPolicy';

export const handler: PreSignUpTriggerHandler = async (event) => {
  // Admin-created accounts (e.g. Admin Console operators) may use any institutional domain.
  if (event.triggerSource !== 'PreSignUp_SignUp') {
    return event;
  }

  const requestedRole = (event.request.userAttributes?.['custom:role'] || '').trim().toLowerCase();
  if (requestedRole === 'admin') {
    throw new Error('Administrator account is fixed and cannot be self-created.');
  }

  const email = (event.request.userAttributes?.email || event.userName || '').trim().toLowerCase();
  const check = await validateOutlookInEmail(email);
  if (!check.ok) {
    throw new Error(check.reason);
  }

  return event;
};
