import nodemailer from 'nodemailer';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';

export interface MailDeliveryResult {
  sent: boolean;
  provider: string;
  error?: string;
}

function escapeHtml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapEmailHtml(title: string, preheader: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#0b0f0a;font-family:'Segoe UI',Arial,sans-serif;color:#f3f7ef;">
  <div style="max-width:620px;margin:0 auto;background:#121810;border:1px solid rgba(163,230,53,0.28);border-radius:14px;overflow:hidden;">
    <div style="padding:20px 26px;background:linear-gradient(135deg,#13210a,#0c100a);border-bottom:1px solid rgba(163,230,53,0.2);">
      <div style="font-size:11px;letter-spacing:1.6px;color:#a3e635;font-weight:700;text-transform:uppercase;">NVIDIA CENTRE OF EXCELLENCE × ADITYA UNIVERSITY</div>
      <h2 style="margin:8px 0 0;font-size:20px;color:#ffffff;">${escapeHtml(title)}</h2>
      <p style="margin:4px 0 0;font-size:12px;color:#9eb095;">${escapeHtml(preheader)}</p>
    </div>
    <div style="padding:24px 26px;line-height:1.6;font-size:14px;color:#e6eee1;">
      ${bodyHtml}
    </div>
    <div style="padding:14px 26px;background:#0c100a;border-top:1px solid rgba(163,230,53,0.12);font-size:11px;color:#8c9984;">
      Aditya University · Surampalem Campus · NVIDIA DGX B200 Centre of Excellence
    </div>
  </div>
</body>
</html>`;
}

export async function sendInstitutionalEmail(
  to: string,
  subject: string,
  html: string,
  text: string
): Promise<MailDeliveryResult> {
  const provider = (process.env.MAIL_PROVIDER || 'outlook_smtp').toLowerCase();
  const smtpUser = (process.env.SMTP_USER || '').trim();
  const smtpPass = process.env.SMTP_PASSWORD || '';
  const smtpHost = (process.env.SMTP_HOST || 'smtp.office365.com').trim();
  const smtpPort = Number(process.env.SMTP_PORT || '587');
  const fromAddr = (process.env.SMTP_FROM || smtpUser || 'noreply@adityauniversity.in').trim();

  if (provider === 'outlook_smtp' && smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        requireTLS: smtpPort === 587,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({ from: fromAddr, to, subject, text, html });
      return { sent: true, provider: 'outlook_smtp' };
    } catch (err: any) {
      console.error('Outlook SMTP error:', err);
      return { sent: false, provider: 'outlook_smtp', error: err?.message || 'SMTP send failed' };
    }
  }

  if (provider === 'ses' || (process.env.SES_FROM_EMAIL || '').trim()) {
    try {
      const ses = new SESv2Client({});
      const sesFrom = (process.env.SES_FROM_EMAIL || fromAddr).trim();
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: sesFrom,
          Destination: { ToAddresses: [to] },
          Content: {
            Simple: {
              Subject: { Data: subject },
              Body: { Text: { Data: text }, Html: { Data: html } },
            },
          },
        })
      );
      return { sent: true, provider: 'aws_ses' };
    } catch (err: any) {
      console.error('AWS SES error:', err);
      return { sent: false, provider: 'aws_ses', error: err?.message || 'SES send failed' };
    }
  }

  console.warn(`[Mailer] No SMTP/SES credentials configured; email skipped for ${to}: ${subject}`);
  return { sent: false, provider: 'unconfigured', error: 'SMTP credentials not configured' };
}

export async function sendApplicationSubmittedEmail(app: {
  applicationId: string;
  fullName: string;
  institutionalId: string;
  email: string;
  department: string;
  role: string;
  programmeTrack: string;
}) {
  const baseUrl = (process.env.APP_PUBLIC_URL || 'https://main.amplifyapp.com').replace(/\/$/, '');
  const trackUrl = `${baseUrl}/track?ref=${encodeURIComponent(app.applicationId)}`;
  const subject = `[NVIDIA CoE × Aditya University] Application Completed & Tracked — ${app.applicationId}`;
  const text = [
    `Hello ${app.fullName},`,
    '',
    'You have successfully completed your NVIDIA Centre of Excellence Programme application and verified your Outlook (.in) email.',
    '',
    `Application ID: ${app.applicationId}`,
    `Institutional ID: ${app.institutionalId}`,
    `Role & Department: ${app.role} | ${app.department}`,
    `Programme Track: ${app.programmeTrack}`,
    'Current Status: Received by Admin (Admin has received your application)',
    '',
    `Your application is being tracked. View live progress anytime: ${trackUrl}`,
    '',
    'You will receive an official approval email as proof of programme registration once the Administrator manually approves your application.',
  ].join('\n');

  const html = wrapEmailHtml(
    'Application Successfully Completed',
    `Application ID: ${app.applicationId}`,
    `
    <p>Hello <strong>${escapeHtml(app.fullName)}</strong>,</p>
    <p>Your institutional Outlook (.in) email has been verified and your <strong>NVIDIA Centre of Excellence Programme application</strong> is complete.</p>
    <div style="margin:18px 0;padding:16px;background:#0b1008;border:1px solid rgba(163,230,53,0.35);border-radius:10px;">
      <div><strong>Application ID:</strong> <span style="color:#a3e635;font-family:monospace;font-size:16px;">${escapeHtml(app.applicationId)}</span></div>
      <div style="margin-top:6px;"><strong>Institutional ID:</strong> ${escapeHtml(app.institutionalId)}</div>
      <div><strong>Role &amp; Department:</strong> ${escapeHtml(app.role)} · ${escapeHtml(app.department)}</div>
      <div><strong>Programme Track:</strong> ${escapeHtml(app.programmeTrack)}</div>
      <div><strong>Current Stage:</strong> <span style="color:#a3e635;">Received by Admin</span> — Admin has received your application</div>
    </div>
    <p><a href="${escapeHtml(trackUrl)}" style="display:inline-block;padding:11px 18px;background:#76b900;color:#0b1006;text-decoration:none;font-weight:700;border-radius:8px;">Track Application (${escapeHtml(app.applicationId)})</a></p>
    `
  );

  return sendInstitutionalEmail(app.email, subject, html, text);
}

export async function sendApplicationStatusEmail(
  app: {
    applicationId: string;
    fullName: string;
    institutionalId: string;
    email: string;
    department: string;
    role: string;
    programmeTrack: string;
    statusLabel: string;
    reviewedAt?: string;
  },
  statusCode: string,
  remarks: string
) {
  const baseUrl = (process.env.APP_PUBLIC_URL || 'https://main.amplifyapp.com').replace(/\/$/, '');
  const trackUrl = `${baseUrl}/track?ref=${encodeURIComponent(app.applicationId)}`;
  const isApproved = statusCode === 'APPROVED';

  if (isApproved) {
    const subject = `[NVIDIA CoE × Aditya University] Programme Registration Approved — ${app.applicationId}`;
    const text = [
      `Congratulations ${app.fullName}!`,
      '',
      `Your NVIDIA Centre of Excellence Programme application (${app.applicationId}) has been manually APPROVED by the Administrator.`,
      '',
      'OFFICIAL PROOF OF PROGRAMME REGISTRATION:',
      `- Application ID: ${app.applicationId}`,
      `- Applicant Name: ${app.fullName}`,
      `- Institutional ID: ${app.institutionalId}`,
      `- Outlook Email: ${app.email}`,
      `- Department & Role: ${app.department} (${app.role})`,
      `- Programme Track: ${app.programmeTrack}`,
      `- Approved On: ${app.reviewedAt || new Date().toISOString()}`,
      `- Coordinator Remarks: ${remarks || 'Approved for NVIDIA CoE Programme entry.'}`,
      '',
      'Keep this email as your official proof of programme registration.',
      `Track & view proof: ${trackUrl}`,
    ].join('\n');

    const html = wrapEmailHtml(
      'Programme Registration Approved',
      `Official Proof of Programme Registration · ${app.applicationId}`,
      `
      <p>Congratulations <strong>${escapeHtml(app.fullName)}</strong>,</p>
      <p>Your application has been <strong>manually reviewed and approved</strong> by the NVIDIA CoE Administrator.</p>
      <div style="margin:18px 0;padding:18px;background:#0b1307;border:2px solid #76b900;border-radius:12px;">
        <div style="font-size:11px;letter-spacing:1.5px;color:#a3e635;font-weight:700;text-transform:uppercase;">Official Proof of Programme Registration</div>
        <div style="margin-top:10px;"><strong>Application ID:</strong> <span style="color:#a3e635;font-family:monospace;font-size:16px;">${escapeHtml(app.applicationId)}</span></div>
        <div><strong>Applicant:</strong> ${escapeHtml(app.fullName)} (${escapeHtml(app.institutionalId)})</div>
        <div><strong>Outlook Email:</strong> ${escapeHtml(app.email)}</div>
        <div><strong>Department &amp; Role:</strong> ${escapeHtml(app.department)} · ${escapeHtml(app.role)}</div>
        <div><strong>Programme Track:</strong> ${escapeHtml(app.programmeTrack)}</div>
        <div><strong>Approved On:</strong> ${escapeHtml(app.reviewedAt || new Date().toISOString())}</div>
        <div><strong>Coordinator Remarks:</strong> ${escapeHtml(remarks || 'Approved for NVIDIA CoE Programme entry.')}</div>
      </div>
      <p><strong>This email serves as your official proof of programme registration.</strong></p>
      <p><a href="${escapeHtml(trackUrl)}" style="display:inline-block;padding:11px 18px;background:#76b900;color:#0b1006;text-decoration:none;font-weight:700;border-radius:8px;">View Approved Registration &amp; Tracking</a></p>
      `
    );
    return sendInstitutionalEmail(app.email, subject, html, text);
  }

  const subject = `[NVIDIA CoE × Aditya University] Application Update (${app.statusLabel}) — ${app.applicationId}`;
  const text = [
    `Hello ${app.fullName},`,
    '',
    `Your application (${app.applicationId}) status has been updated to: ${app.statusLabel}.`,
    `Remarks: ${remarks || 'Updated by NVIDIA CoE Administrator.'}`,
    '',
    `Track live progress: ${trackUrl}`,
  ].join('\n');

  const html = wrapEmailHtml(
    `Application Status: ${app.statusLabel}`,
    `Application ID: ${app.applicationId}`,
    `
    <p>Hello <strong>${escapeHtml(app.fullName)}</strong>,</p>
    <p>Your NVIDIA CoE Programme application status has been updated.</p>
    <div style="margin:18px 0;padding:16px;background:#0b1008;border:1px solid rgba(163,230,53,0.35);border-radius:10px;">
      <div><strong>Application ID:</strong> <span style="color:#a3e635;font-family:monospace;">${escapeHtml(app.applicationId)}</span></div>
      <div style="margin-top:6px;"><strong>Current Stage:</strong> ${escapeHtml(app.statusLabel)}</div>
      <div><strong>Remarks:</strong> ${escapeHtml(remarks || 'Updated by NVIDIA CoE Administrator.')}</div>
    </div>
    <p><a href="${escapeHtml(trackUrl)}" style="display:inline-block;padding:10px 16px;background:#76b900;color:#0b1006;text-decoration:none;font-weight:700;border-radius:8px;">Track Application Progress</a></p>
    `
  );
  return sendInstitutionalEmail(app.email, subject, html, text);
}
