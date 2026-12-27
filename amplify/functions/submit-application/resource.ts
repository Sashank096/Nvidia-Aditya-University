import { defineFunction } from '@aws-amplify/backend';

export const submitApplicationFn = defineFunction({
  name: 'submit-application',
  resourceGroupName: 'data',
  timeoutSeconds: 20,
  environment: {
    MAIL_PROVIDER: process.env.MAIL_PROVIDER ?? 'outlook_smtp',
    SMTP_HOST: process.env.SMTP_HOST ?? 'smtp.office365.com',
    SMTP_PORT: process.env.SMTP_PORT ?? '587',
    SMTP_USER: process.env.SMTP_USER ?? '',
    SMTP_PASSWORD: process.env.SMTP_PASSWORD ?? '',
    SMTP_FROM: process.env.SMTP_FROM ?? '',
    SES_FROM_EMAIL: process.env.SES_FROM_EMAIL ?? '',
    APP_PUBLIC_URL: process.env.APP_PUBLIC_URL ?? 'https://main.amplifyapp.com',
    ALLOWED_OUTLOOK_IN_DOMAINS: process.env.ALLOWED_OUTLOOK_IN_DOMAINS ?? 'adityauniversity.in',
    VERIFY_OUTLOOK_MX: process.env.VERIFY_OUTLOOK_MX ?? 'true',
  },
});
