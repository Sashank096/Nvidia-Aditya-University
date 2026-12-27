import type { CustomMessageTriggerHandler } from 'aws-lambda';

export const handler: CustomMessageTriggerHandler = async (event) => {
  const code = event.request.codeParameter;
  const fullName = event.request.userAttributes?.name || 'Applicant';

  if (
    event.triggerSource === 'CustomMessage_SignUp' ||
    event.triggerSource === 'CustomMessage_ResendCode'
  ) {
    event.response.emailSubject = `NVIDIA CoE × Aditya University — 6-Digit Verification Code: ${code}`;
    event.response.emailMessage = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0e140c;color:#f3f7ef;border-radius:12px;border:1px solid #76b900;">
        <div style="font-size:11px;letter-spacing:1.4px;color:#a3e635;font-weight:700;">NVIDIA CENTRE OF EXCELLENCE × ADITYA UNIVERSITY</div>
        <h2 style="margin:10px 0 6px;color:#ffffff;">Verify Your Outlook (.in) Email</h2>
        <p style="color:#d7e2d1;">Hello <strong>${fullName}</strong>,</p>
        <p style="color:#d7e2d1;">Use this 6-digit verification code to verify your university Outlook address and complete your programme registration application:</p>
        <div style="margin:20px 0;padding:16px;text-align:center;background:#090d08;border:1px solid #76b900;border-radius:10px;">
          <div style="font-size:32px;font-weight:800;letter-spacing:8px;color:#a3e635;">${code}</div>
        </div>
        <p style="font-size:12px;color:#9eb095;">After confirming this 6-digit code and completing sign-in, you will receive your official Application ID and tracking link.</p>
      </div>
    `;
  } else if (event.triggerSource === 'CustomMessage_ForgotPassword') {
    event.response.emailSubject = `NVIDIA CoE × Aditya University — Password Reset Code`;
    event.response.emailMessage = `Your 6-digit password reset verification code is: <strong>${code}</strong>`;
  }

  return event;
};
