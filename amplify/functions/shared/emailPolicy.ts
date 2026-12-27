import dns from 'node:dns';

const BLOCKED_PUBLIC_DOMAINS = new Set([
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

async function usesOutlookMx(domain: string): Promise<boolean> {
  try {
    const records = await dns.promises.resolveMx(domain);
    return records.some((mx) => {
      const host = (mx.exchange || '').replace(/\.$/, '').toLowerCase();
      return (
        host.endsWith('.mail.protection.outlook.com') ||
        host.endsWith('.outlook.com') ||
        host.includes('outlook')
      );
    });
  } catch {
    return false;
  }
}

export async function validateOutlookInEmail(email: string): Promise<{ ok: boolean; reason: string }> {
  const cleaned = (email || '').trim().toLowerCase();
  const parts = cleaned.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1] || !parts[1].includes('.')) {
    return { ok: false, reason: 'Enter a valid institutional Outlook (.in) email address.' };
  }

  const domain = parts[1];
  if (BLOCKED_PUBLIC_DOMAINS.has(domain)) {
    return {
      ok: false,
      reason: `@${domain} is not permitted. Only institutional Outlook (.in) emails (for example, 25b11aia75@adityauniversity.in) are accepted.`,
    };
  }

  if (!domain.endsWith('.in')) {
    return {
      ok: false,
      reason:
        'Only university Outlook (.in) domains are accepted (for example, 25b11aia75@adityauniversity.in). Gmail and .com webmail are blocked.',
    };
  }

  const allowed = (process.env.ALLOWED_OUTLOOK_IN_DOMAINS || 'adityauniversity.in')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

  if (allowed.includes(domain)) {
    return { ok: true, reason: `Verified institutional Outlook (.in) domain @${domain}` };
  }

  const verifyMx = (process.env.VERIFY_OUTLOOK_MX || 'true').toLowerCase() !== 'false';
  if (verifyMx && (await usesOutlookMx(domain))) {
    return { ok: true, reason: `Verified Outlook Microsoft 365 MX routing for @${domain}` };
  }

  return {
    ok: false,
    reason: `@${domain} is not verified as an Outlook (.in) institutional domain. Use your university email such as 25b11aia75@adityauniversity.in.`,
  };
}
