# AWS Amplify Gen 2 Deployment & Outlook (.in) Setup Guide

This repository deploys cleanly as an **AWS Amplify Gen 2** full-stack application (`nvidia-aditya-university`) on the AWS Free Tier, while remaining 100% runnable locally with FastAPI + SQLite.

---

## Architecture Overview

1. **AWS Amplify Hosting (`amplify.yml`)**
   - Builds the Vite + React frontend (`frontend/dist`) and deploys the Amplify Gen 2 backend (`amplify/`).
   - Generates `frontend/public/amplify_outputs.json` during CI/CD via `npx ampx pipeline-deploy`.
   - When `amplify_outputs.json` is absent locally, the frontend automatically runs against the local FastAPI backend (`http://127.0.0.1:8000/api`).

2. **AWS Amplify Auth (`amplify/auth/`)**
   - Enforces **institutional Outlook (`.in`) emails only** (e.g. `25b11aia75@adityauniversity.in`) via the Cognito `preSignUp` Lambda trigger (`amplify/auth/pre-sign-up/handler.ts`), checking `@adityauniversity.in` and Microsoft 365 Outlook MX records while rejecting `@gmail.com`, `@outlook.com`, `@yahoo.com`, etc.
   - Sends the **6-digit verification code** using Cognito `customMessage` (`amplify/auth/custom-message/handler.ts`).

3. **AWS Amplify Data (`amplify/data/resource.ts`) & Lambdas (`amplify/functions/`)**
   - `submitProgrammeApplication`: Generates a unique `APP-YYYY-NNNN` Application ID, records `RECEIVED_BY_ADMIN` ("Admin has received your application"), and sends the confirmation email with live tracking link (`/track?ref=APP-YYYY-NNNN`).
   - `reviewProgrammeApplication` (Admin group only): Transitions applications to `UNDER_REVIEW`, `ON_PROCESS`, `APPROVED`, or `REJECTED`, writes timeline audit events, and sends the official **Proof of Programme Registration** email upon approval.
   - `trackProgrammeApplication`: Powers public and applicant 4-step milestone tracking by `APP-ID` or university Outlook (`.in`) email.

---

## Deploying to AWS Amplify (Free Tier)

1. Open the **AWS Amplify Console** (`ap-south-1` Mumbai recommended) → **Create new app** → **Deploy with Git provider**.
2. Select repository **`Sashank096/Nvidia-Aditya-University`**, branch **`main`** (after merging the PR), and set app name to **`nvidia-aditya-university`**.
3. Ensure the Amplify service role has `AmplifyBackendDeployFullAccess` so `npx ampx pipeline-deploy` provisions Cognito, AppSync, DynamoDB, S3, and Lambda.
4. Set the following **Environment Variables** in **Amplify Console → Hosting → Environment variables** (so Outlook SMTP sends application confirmation & approval proof emails):
   - `MAIL_PROVIDER` = `outlook_smtp` *(or `ses` if using Amazon SES)*
   - `SMTP_HOST` = `smtp.office365.com`
   - `SMTP_PORT` = `587`
   - `SMTP_USER` = `<your-adityauniversity.in-sender-mailbox>`
   - `SMTP_PASSWORD` = `<app-password-or-mailbox-password>`
   - `SMTP_FROM` = `<your-adityauniversity.in-sender-mailbox>`
   - `APP_PUBLIC_URL` = `https://main.<your-app-id>.amplifyapp.com`
   - `ALLOWED_OUTLOOK_IN_DOMAINS` = `adityauniversity.in`
   - `VERIFY_OUTLOOK_MX` = `true`
5. Click **Save and deploy**.
6. **Fixed Admin User in Cognito**:
   - The Administrator account is fixed (`25b11aia75@adityauniversity.in`) in AWS Cognito User Pool and assigned to the **`Admin`** group; self-registration cannot create Admin accounts.
   - Admin signs in at `/login?mode=admin`, opens **Applications** to move candidates to **On Process** or manually **Approve** them (sending their official registration proof email), and can update their password under **Profile & Security** or via **Forgot / Change Password** on `/login`.
