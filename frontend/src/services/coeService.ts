import {
  autoSignIn,
  confirmResetPassword,
  confirmSignUp,
  fetchAuthSession,
  fetchUserAttributes,
  getCurrentUser,
  resendSignUpCode,
  resetPassword,
  signIn,
  signOut,
  signUp,
  updatePassword,
  updateUserAttributes,
} from 'aws-amplify/auth';
import api from './api';
import { getAmplifyDataClient, isAmplifyEnabled } from './amplifyClient';
import type { AuthUser, ProgrammeApplication, TimelineEvent, TrackingStep } from '../types/coe';

const BLOCKED_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.in',
  'yahoo.co.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
  'rediffmail.com',
  'aol.com',
]);

export const PROGRAMME_TRACKS = [
  'NVIDIA CoE DGX B200 Programme',
  'Generative AI & Large Language Models Cohort',
  'Computer Vision & Healthcare AI Track',
  'Faculty Research & AI Enterprise Access',
  'HPC, CUDA & Quantum Computing Track',
];

const STATUS_TO_CODE: Record<string, string> = {
  'Received by Admin': 'RECEIVED_BY_ADMIN',
  'Under Review': 'UNDER_REVIEW',
  'On Process': 'ON_PROCESS',
  Approved: 'APPROVED',
  Rejected: 'REJECTED',
};

const CODE_TO_STATUS: Record<string, string> = {
  RECEIVED_BY_ADMIN: 'Received by Admin',
  UNDER_REVIEW: 'Under Review',
  ON_PROCESS: 'On Process',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

export function validateOutlookInEmailClient(email: string): { ok: boolean; reason: string } {
  const cleaned = (email || '').trim().toLowerCase();
  const parts = cleaned.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1] || !parts[1].includes('.')) {
    return { ok: false, reason: 'Enter a valid Aditya University email address.' };
  }
  const domain = parts[1];
  if (BLOCKED_DOMAINS.has(domain)) {
    return {
      ok: false,
      reason: `@${domain} is not accepted. Use your Aditya University email ending in @adityauniversity.in.`,
    };
  }
  if (!domain.endsWith('.in')) {
    return {
      ok: false,
      reason: 'Use your Aditya University email ending in @adityauniversity.in.',
    };
  }
  return { ok: true, reason: '' };
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeAmplifyApplication(raw: any): ProgrammeApplication {
  const statusLabel = CODE_TO_STATUS[raw.status] || raw.statusLabel || raw.status || 'Received by Admin';
  const steps = safeJsonParse<TrackingStep[]>(raw.stepsJson, []);
  const timeline = safeJsonParse<TimelineEvent[]>(raw.timelineJson, []);
  return {
    id: raw.id || raw.applicationId,
    application_id: raw.applicationId,
    reference: raw.reference || raw.applicationId,
    kind: raw.kind || 'Programme Entry Registration',
    title: raw.title || raw.programmeTrack || 'NVIDIA CoE DGX B200 Programme',
    full_name: raw.fullName,
    institutional_id: raw.institutionalId,
    email: raw.email,
    phone: raw.phone,
    department: raw.department,
    role: raw.role,
    academic_year: raw.academicYear,
    designation: raw.designation,
    programme_track: raw.programmeTrack,
    email_verified: raw.emailVerified ?? true,
    status: statusLabel,
    status_summary: raw.statusSummary,
    remarks: raw.adminRemarks || raw.statusSummary,
    admin_remarks: raw.adminRemarks,
    confirmation_email_sent: raw.confirmationEmailSent,
    approval_email_sent: raw.approvalEmailSent,
    reviewed_at: raw.reviewedAt,
    created_at: raw.createdAt,
    steps,
    timeline,
  };
}

async function buildAmplifyAuthUser(app?: ProgrammeApplication | null): Promise<AuthUser> {
  const [cu, attrs, session] = await Promise.all([
    getCurrentUser(),
    fetchUserAttributes(),
    fetchAuthSession(),
  ]);
  const groups = (session.tokens?.accessToken?.payload?.['cognito:groups'] as string[] | undefined) || [];
  const isAdmin = groups.includes('Admin');
  const rawRole = attrs['custom:role'] || 'Student';
  const role = isAdmin ? 'Admin' : rawRole === 'Admin' ? 'Student' : rawRole;
  const isApproved = isAdmin || app?.status === 'Approved';

  return {
    id: cu.userId,
    full_name: attrs.name || attrs.fullname || app?.full_name || attrs.email || 'Member',
    institutional_id: attrs['custom:institutional_id'] || app?.institutional_id || (isAdmin ? 'ADMIN' : 'PENDING'),
    email: (attrs.email || cu.signInDetails?.loginId || '').toLowerCase(),
    phone: attrs['custom:phone'] || '',
    department: attrs['custom:department'] || app?.department || (isAdmin ? 'NVIDIA CoE' : 'AI & ML'),
    role,
    academic_year: attrs['custom:academic_year'],
    designation: attrs['custom:designation'],
    programme_track: attrs['custom:programme_track'] || app?.programme_track,
    area_of_interest: attrs['custom:area_of_interest'],
    technical_skills: attrs['custom:technical_skills'],
    is_active: true,
    is_approved: isApproved,
    email_verified: true,
  };
}

export async function getCurrentSessionUser(): Promise<AuthUser | null> {
  if (!isAmplifyEnabled()) {
    const t = localStorage.getItem('coe_token');
    if (!t) return null;
    try {
      const r = await api.get('/auth/me');
      return r.data;
    } catch {
      localStorage.removeItem('coe_token');
      return null;
    }
  }

  try {
    await getCurrentUser();
    const attrs = await fetchUserAttributes();
    const session = await fetchAuthSession();
    const groups = (session.tokens?.accessToken?.payload?.['cognito:groups'] as string[] | undefined) || [];
    const isAdmin = groups.includes('Admin');
    let app: ProgrammeApplication | null = null;
    if (!isAdmin && attrs.email) {
      app = await getMyApplication();
    }
    return await buildAmplifyAuthUser(app);
  } catch {
    return null;
  }
}

export async function logoutSession(): Promise<void> {
  localStorage.removeItem('coe_token');
  sessionStorage.removeItem('coe_pending_signup');
  if (isAmplifyEnabled()) {
    try {
      await signOut();
    } catch {
      // Ignore signOut errors if already signed out
    }
  }
}

export async function registerApplicant(payload: {
  full_name: string;
  institutional_id: string;
  email: string;
  phone: string;
  department: string;
  role: string;
  academic_year?: string;
  designation?: string;
  programme_track?: string;
  area_of_interest?: string;
  technical_skills?: string;
  password: string;
  verified_by_supabase?: boolean;
}) {
  if (!['Student', 'Faculty', 'Research Scholar'].includes(payload.role.trim())) {
    throw new Error('Administrator account is fixed. Register as Student, Faculty, or Research Scholar.');
  }
  const email = payload.email.trim().toLowerCase();
  const check = validateOutlookInEmailClient(email);
  if (!check.ok) {
    throw new Error(check.reason);
  }

  if (!isAmplifyEnabled()) {
    const res = await api.post('/auth/register', payload);
    return {
      verificationRequired: Boolean(res.data.verification_required),
      email: res.data.email || email,
      message: res.data.message,
      emailDelivery: res.data.email_delivery,
      application: res.data.application,
      user: res.data.user,
    };
  }

  sessionStorage.setItem('coe_pending_signup', JSON.stringify({ ...payload, email }));
  const { nextStep } = await signUp({
    username: email,
    password: payload.password,
    options: {
      userAttributes: {
        email,
        name: payload.full_name.trim(),
        'custom:institutional_id': payload.institutional_id.trim().toUpperCase(),
        'custom:phone': payload.phone.trim(),
        'custom:department': payload.department.trim(),
        'custom:role': payload.role.trim(),
        ...(payload.academic_year ? { 'custom:academic_year': payload.academic_year } : {}),
        ...(payload.designation ? { 'custom:designation': payload.designation } : {}),
        ...(payload.programme_track ? { 'custom:programme_track': payload.programme_track } : {}),
        ...(payload.area_of_interest ? { 'custom:area_of_interest': payload.area_of_interest } : {}),
        ...(payload.technical_skills ? { 'custom:technical_skills': payload.technical_skills } : {}),
      },
      autoSignIn: true,
    },
  });

  return {
    verificationRequired: nextStep.signUpStep === 'CONFIRM_SIGN_UP',
    email,
    message: `A 6-digit AWS Amplify verification code was sent to ${email}.`,
    emailDelivery: { sent: true, provider: 'aws_cognito' },
  };
}

async function syncAmplifyApplicationOnAuth(fallbackProfile?: any): Promise<ProgrammeApplication | null> {
  const client = getAmplifyDataClient();
  if (!client) return null;
  const attrs = await fetchUserAttributes();
  const profile = fallbackProfile || {};
  const res = await client.mutations.submitProgrammeApplication({
    fullName: attrs.name || profile.full_name || attrs.email || 'Applicant',
    institutionalId: attrs['custom:institutional_id'] || profile.institutional_id || 'PENDING',
    phone: attrs['custom:phone'] || profile.phone || '-',
    department: attrs['custom:department'] || profile.department || 'AI & ML',
    role: attrs['custom:role'] || profile.role || 'Student',
    academicYear: attrs['custom:academic_year'] || profile.academic_year || undefined,
    designation: attrs['custom:designation'] || profile.designation || undefined,
    programmeTrack:
      attrs['custom:programme_track'] || profile.programme_track || 'NVIDIA CoE DGX B200 Programme',
    areaOfInterest: attrs['custom:area_of_interest'] || profile.area_of_interest || undefined,
    technicalSkills: attrs['custom:technical_skills'] || profile.technical_skills || undefined,
  });
  if (res.errors?.length) {
    throw new Error(res.errors[0].message);
  }
  return res.data ? normalizeAmplifyApplication(res.data) : null;
}

export async function verifyApplicantEmail(email: string, code: string, passwordForFallback?: string) {
  const cleanedEmail = email.trim().toLowerCase();
  const cleanedCode = code.trim();

  if (!isAmplifyEnabled()) {
    const res = await api.post('/auth/verify-email', { email: cleanedEmail, code: cleanedCode });
    localStorage.setItem('coe_token', res.data.access_token);
    return {
      user: res.data.user as AuthUser,
      application: res.data.application as ProgrammeApplication,
      emailDelivery: res.data.email_delivery,
    };
  }

  await confirmSignUp({ username: cleanedEmail, confirmationCode: cleanedCode });
  const pendingRaw = sessionStorage.getItem('coe_pending_signup');
  const pending = pendingRaw ? safeJsonParse<any>(pendingRaw, {}) : {};

  try {
    await autoSignIn();
  } catch {
    const pw = passwordForFallback || pending.password;
    if (pw) {
      await signIn({ username: cleanedEmail, password: pw });
    } else {
      return { requiresManualLogin: true, user: null, application: null };
    }
  }

  const app = await syncAmplifyApplicationOnAuth(pending);
  sessionStorage.removeItem('coe_pending_signup');
  const user = await buildAmplifyAuthUser(app);
  return { user, application: app, emailDelivery: { sent: true, provider: 'amplify' } };
}

export async function resendVerificationCode(email: string) {
  const cleaned = email.trim().toLowerCase();
  if (!isAmplifyEnabled()) {
    const res = await api.post('/auth/resend-code', { email: cleaned });
    return res.data;
  }
  await resendSignUpCode({ username: cleaned });
  return { message: `A new 6-digit verification code was sent to ${cleaned}.` };
}

export async function loginUser(email: string, password: string, mode: 'student' | 'admin') {
  const cleanedEmail = email.trim().toLowerCase();
  if (mode === 'student') {
    const check = validateOutlookInEmailClient(cleanedEmail);
    if (!check.ok) {
      throw new Error(check.reason);
    }
  }

  if (!isAmplifyEnabled()) {
    try {
      const res = await api.post('/auth/login', { email: cleanedEmail, password });
      const user: AuthUser = res.data.user;
      if (mode === 'admin' && user.role !== 'Admin') {
        throw new Error(
          'This account is registered as a Student/Academic member. Switch to Student Login or sign in with an Admin account.'
        );
      }
      localStorage.setItem('coe_token', res.data.access_token);
      return {
        verificationRequired: false,
        user,
        application: res.data.application as ProgrammeApplication | null,
      };
    } catch (err: any) {
      const data = err?.response?.data;
      if (data?.verification_required) {
        return {
          verificationRequired: true,
          email: data.email || cleanedEmail,
          message: data.detail,
        };
      }
      throw new Error(data?.detail || err?.message || 'Invalid email or password');
    }
  }

  const res = await signIn({ username: cleanedEmail, password });
  if (res.nextStep?.signInStep === 'CONFIRM_SIGN_UP') {
    await resendSignUpCode({ username: cleanedEmail });
    return {
      verificationRequired: true,
      email: cleanedEmail,
      message: `Verify your Outlook (.in) email first. A 6-digit code was sent to ${cleanedEmail}.`,
    };
  }

  const session = await fetchAuthSession();
  const groups = (session.tokens?.accessToken?.payload?.['cognito:groups'] as string[] | undefined) || [];
  const isAdmin = groups.includes('Admin');
  if (mode === 'admin' && !isAdmin) {
    await signOut();
    throw new Error('This account is not in the Admin group. Use Student/Faculty Login.');
  }

  const app = isAdmin ? null : await syncAmplifyApplicationOnAuth();
  const user = await buildAmplifyAuthUser(app);
  return { verificationRequired: false, user, application: app };
}

export async function getMyApplication(): Promise<ProgrammeApplication | null> {
  if (!isAmplifyEnabled()) {
    const res = await api.get('/applications/me');
    return res.data;
  }
  const client = getAmplifyDataClient();
  if (!client) return null;
  const attrs = await fetchUserAttributes();
  const email = (attrs.email || '').toLowerCase();
  if (!email) return null;
  const { data } = await client.models.ProgrammeApplication.listApplicationsByEmail({ email });
  if (!data?.length) {
    return await syncAmplifyApplicationOnAuth();
  }
  const app = data[0];
  const { data: timeline } = await client.models.ApplicationTimelineEvent.listTimelineByApplicationId({
    applicationId: app.applicationId,
  });
  const trackRes = await client.queries.trackProgrammeApplication({ ref: app.applicationId });
  if (trackRes.data) {
    const normalized = normalizeAmplifyApplication(trackRes.data);
    return { ...normalized, email: app.email, phone: app.phone, timeline: timeline || normalized.timeline };
  }
  return normalizeAmplifyApplication(app);
}

export async function trackApplication(ref: string): Promise<ProgrammeApplication> {
  if (!isAmplifyEnabled()) {
    const res = await api.get('/public/application-status', { params: { ref: ref.trim() } });
    return res.data;
  }
  const client = getAmplifyDataClient();
  let authMode: 'userPool' | 'apiKey' = 'apiKey';
  try {
    await getCurrentUser();
    authMode = 'userPool';
  } catch {
    authMode = 'apiKey';
  }
  const res = await client.queries.trackProgrammeApplication({ ref: ref.trim() }, { authMode });
  if (res.errors?.length || !res.data) {
    throw new Error(res.errors?.[0]?.message || 'No application found for this reference ID');
  }
  return normalizeAmplifyApplication(res.data);
}

export async function listApplicationsAdmin(filters?: {
  status?: string;
  role?: string;
  search?: string;
}): Promise<ProgrammeApplication[]> {
  if (!isAmplifyEnabled()) {
    const res = await api.get('/applications', { params: filters });
    return res.data;
  }
  const client = getAmplifyDataClient();
  const { data } = await client.models.ProgrammeApplication.list({ limit: 500 });
  const rows = (data || []).map((a: any) => normalizeAmplifyApplication(a));
  return rows.filter((r: ProgrammeApplication) => {
    if (filters?.status && r.status !== filters.status) return false;
    if (filters?.role && r.role !== filters.role) return false;
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      const hay = `${r.application_id} ${r.full_name} ${r.email} ${r.institutional_id} ${r.department}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export async function reviewApplicationAdmin(
  applicationId: string,
  status: string,
  remarks: string
): Promise<ProgrammeApplication & { email_delivery?: any }> {
  if (!isAmplifyEnabled()) {
    const res = await api.patch(`/applications/${encodeURIComponent(applicationId)}/review`, {
      status,
      remarks,
    });
    return res.data;
  }
  const client = getAmplifyDataClient();
  const code = STATUS_TO_CODE[status] || status;
  const res = await client.mutations.reviewProgrammeApplication({
    applicationId,
    status: code,
    remarks,
  });
  if (res.errors?.length || !res.data) {
    throw new Error(res.errors?.[0]?.message || 'Could not update application');
  }
  const normalized = normalizeAmplifyApplication(res.data);
  return {
    ...normalized,
    email_delivery: {
      sent: Boolean(res.data.emailSent),
      provider: res.data.emailProvider || 'amplify',
    },
  };
}

export async function fetchDevOutbox(): Promise<any[]> {
  if (isAmplifyEnabled()) return [];
  try {
    const res = await api.get('/dev/outbox');
    return Array.isArray(res.data) ? res.data : [];
  } catch {
    return [];
  }
}

export function validatePasswordPolicy(password: string): { ok: boolean; reason: string } {
  const pw = password || '';
  if (
    pw.length < 8 ||
    !/[A-Z]/.test(pw) ||
    !/[a-z]/.test(pw) ||
    !/[0-9]/.test(pw) ||
    !/[^A-Za-z0-9]/.test(pw)
  ) {
    return {
      ok: false,
      reason: 'Use at least 8 characters with uppercase, lowercase, number, and special character.',
    };
  }
  return { ok: true, reason: '' };
}

export async function changeAccountPassword(currentPassword: string, newPassword: string) {
  const check = validatePasswordPolicy(newPassword);
  if (!check.ok) {
    throw new Error(check.reason);
  }
  if (!isAmplifyEnabled()) {
    const res = await api.post('/auth/change-password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
    return res.data;
  }
  await updatePassword({ oldPassword: currentPassword, newPassword });
  return { message: 'Password updated successfully.' };
}

export async function requestPasswordReset(email: string) {
  const cleaned = email.trim().toLowerCase();
  if (!isAmplifyEnabled()) {
    const res = await api.post('/auth/forgot-password', { email: cleaned });
    return res.data;
  }
  await resetPassword({ username: cleaned });
  return { message: `A 6-digit password reset verification code was sent to ${cleaned}.` };
}

export async function confirmPasswordResetCode(email: string, code: string, newPassword: string) {
  const check = validatePasswordPolicy(newPassword);
  if (!check.ok) {
    throw new Error(check.reason);
  }
  const cleaned = email.trim().toLowerCase();
  const cleanedCode = code.trim();
  if (!isAmplifyEnabled()) {
    const res = await api.post('/auth/reset-password', {
      email: cleaned,
      code: cleanedCode,
      new_password: newPassword,
    });
    return res.data;
  }
  await confirmResetPassword({
    username: cleaned,
    confirmationCode: cleanedCode,
    newPassword,
  });
  return { message: 'Password reset successfully. Sign in with your new password.' };
}

export async function updateAccountProfile(
  currentUser: AuthUser,
  patch: {
    full_name: string;
    phone: string;
    department: string;
    area_of_interest?: string;
    technical_skills?: string;
  }
): Promise<AuthUser> {
  if (!isAmplifyEnabled()) {
    const res = await api.put('/users/me', patch);
    return res.data as AuthUser;
  }
  await updateUserAttributes({
    userAttributes: {
      name: patch.full_name.trim(),
      'custom:phone': patch.phone.trim(),
      'custom:department': patch.department.trim(),
      ...(patch.area_of_interest !== undefined ? { 'custom:area_of_interest': patch.area_of_interest } : {}),
      ...(patch.technical_skills !== undefined ? { 'custom:technical_skills': patch.technical_skills } : {}),
    },
  });
  return {
    ...currentUser,
    full_name: patch.full_name.trim(),
    phone: patch.phone.trim(),
    department: patch.department.trim(),
    area_of_interest: patch.area_of_interest,
    technical_skills: patch.technical_skills,
  };
}
