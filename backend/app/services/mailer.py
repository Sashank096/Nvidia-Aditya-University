"""Email delivery service supporting Outlook/Microsoft 365 SMTP and local dev outbox."""
from __future__ import annotations

import logging
import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage
from html import escape
from typing import Any

from ..config import settings

logger = logging.getLogger("nvidia_coe.mailer")

# In-memory dev outbox used ONLY when APP_ENV == "development" and SMTP is unconfigured.
DEV_OUTBOX: list[dict[str, Any]] = []


def _format_dt(value: Any) -> str:
    if not value:
        return datetime.now(timezone.utc).strftime("%d %b %Y, %H:%M UTC")
    if isinstance(value, str):
        return value
    try:
        return value.strftime("%d %b %Y, %H:%M UTC")
    except Exception:
        return str(value)


def send_email(to_email: str, subject: str, html_body: str, text_body: str, kind: str = "general", meta: dict[str, Any] | None = None) -> dict[str, Any]:
    """Send an email via Outlook SMTP if configured, otherwise store in local dev outbox."""
    sender = (settings.SMTP_FROM or settings.SMTP_USER or "noreply@adityauniversity.in").strip()
    smtp_ready = bool(settings.SMTP_USER.strip() and settings.SMTP_PASSWORD.strip())

    provider = (settings.MAIL_PROVIDER or "gmail_smtp").strip().lower()
    if provider in ("gmail_smtp", "outlook_smtp") and smtp_ready:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = sender
        msg["To"] = to_email
        msg.set_content(text_body)
        msg.add_alternative(html_body, subtype="html")
        try:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
                server.ehlo()
                server.starttls()
                server.ehlo()
                server.login(settings.SMTP_USER.strip(), settings.SMTP_PASSWORD)
                server.send_message(msg)
            return {"sent": True, "provider": provider, "to": to_email, "subject": subject}
        except Exception as exc:
            logger.warning("%s SMTP delivery failed for %s: %s", provider, to_email, exc)
            return {"sent": False, "provider": provider, "to": to_email, "subject": subject, "error": str(exc)}

    if settings.APP_ENV == "development":
        entry = {
            "id": len(DEV_OUTBOX) + 1,
            "kind": kind,
            "to": to_email,
            "from": sender,
            "subject": subject,
            "text": text_body,
            "html": html_body,
            "meta": meta or {},
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        DEV_OUTBOX.insert(0, entry)
        if len(DEV_OUTBOX) > 50:
            DEV_OUTBOX.pop()
        logger.info("[DEV OUTBOX] %s -> %s | %s", kind, to_email, subject)
        return {"sent": True, "provider": "dev_outbox", "to": to_email, "subject": subject}

    return {"sent": False, "provider": "unconfigured", "to": to_email, "subject": subject, "error": "SMTP credentials not configured"}


def _wrap_html(title: str, preheader: str, content_html: str) -> str:
    public_base = settings.APP_PUBLIC_URL.rstrip("/")
    nvidia_logo = f"{public_base}/media/nvidia-logo.svg"
    aditya_logo = f"{public_base}/media/aditya-logo.svg"
    return f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#eef2ed;font-family:'Segoe UI',Arial,sans-serif;color:#1a2117;">
  <div style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #dfe7dc;border-radius:16px;overflow:hidden;">
    <div style="padding:26px 34px 20px;background:#ffffff;border-bottom:1px solid #edf1eb;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
        <tr>
          <td style="width:50%;vertical-align:middle;">
            <img src="{escape(nvidia_logo)}" alt="NVIDIA" width="172" style="display:block;width:172px;max-width:100%;height:auto;" />
          </td>
          <td style="width:50%;vertical-align:middle;text-align:right;">
            <img src="{escape(aditya_logo)}" alt="Aditya University" width="158" style="display:inline-block;width:158px;max-width:100%;height:auto;" />
          </td>
        </tr>
      </table>
      <div style="margin-top:16px;font-size:11px;letter-spacing:1.6px;color:#76b900;font-weight:800;text-transform:uppercase;">NVIDIA CENTRE OF EXCELLENCE × ADITYA UNIVERSITY</div>
    </div>
    <div style="padding:30px 34px;line-height:1.65;font-size:15px;color:#25301f;">
      <h1 style="margin:0 0 18px;font-size:30px;line-height:1.18;color:#111810;">{escape(title)}</h1>
      <p style="margin:0 0 20px;color:#6a7564;">{escape(preheader)}</p>
      {content_html}
    </div>
    <div style="padding:16px 34px;background:#f7faf6;border-top:1px solid #edf1eb;font-size:11px;color:#7a8673;">
      Aditya University · Surampalem Campus · NVIDIA DGX B200 Centre of Excellence<br/>
      Automated institutional notification — do not reply directly unless instructed by your coordinator.
    </div>
  </div>
</body>
</html>"""


def _send_otp_email(
    to_email: str,
    full_name: str,
    code: str,
    *,
    kind: str,
    subject: str,
    heading: str,
    preheader: str,
    intro_text: str,
    footer_note: str,
) -> dict[str, Any]:
    text = (
        f"Hello {full_name},\n\n"
        f"{intro_text}\n\n"
        f"    {code}\n\n"
        f"This code expires in {settings.OTP_EXPIRE_MINUTES} minutes.\n"
        f"{footer_note}\n\n"
        f"NVIDIA CoE × Aditya University"
    )
    html = _wrap_html(
        heading,
        preheader,
        f"""
        <p>Hello <strong>{escape(full_name)}</strong>,</p>
        <p>{escape(intro_text)} (<code>{escape(to_email)}</code>):</p>
        <div style="margin:22px 0;padding:18px;text-align:center;background:#0b1008;border:1px solid #76b900;border-radius:12px;">
          <div style="font-size:11px;letter-spacing:1.4px;color:#9eb095;text-transform:uppercase;">6-Digit Verification Code</div>
          <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#a3e635;margin-top:6px;">{escape(code)}</div>
        </div>
        <p style="font-size:12px;color:#9eb095;">This code expires in {settings.OTP_EXPIRE_MINUTES} minutes. {escape(footer_note)}</p>
        """,
    )
    return send_email(to_email, subject, html, text, kind=kind, meta={"otp_code": code})


def send_verification_otp_email(to_email: str, full_name: str, code: str) -> dict[str, Any]:
    return _send_otp_email(
        to_email,
        full_name,
        code,
        kind="verification_otp",
        subject=f"[NVIDIA CoE × Aditya University] Your 6-Digit Verification Code: {code}",
        heading="Verify Your University Outlook Email",
        preheader="6-Digit AWS Amplify / Institutional Verification Password",
        intro_text="Use the 6-digit verification code below to verify your institutional Outlook (.in) email and complete your NVIDIA CoE Programme entry application",
        footer_note="Once verified, you will receive your official Application ID and live tracking details.",
    )


def send_password_reset_otp_email(to_email: str, full_name: str, code: str) -> dict[str, Any]:
    return _send_otp_email(
        to_email,
        full_name,
        code,
        kind="password_reset_otp",
        subject=f"[NVIDIA CoE × Aditya University] Password Reset Code: {code}",
        heading="Reset Your Portal Password",
        preheader="6-Digit Security Code for Password Change / Reset",
        intro_text="Use this 6-digit security code to verify your identity and set a new password for your NVIDIA CoE account",
        footer_note="If you did not request a password reset, you can safely ignore this message.",
    )


def send_application_submitted_email(app_record: Any) -> dict[str, Any]:
    track_url = f"{settings.APP_PUBLIC_URL.rstrip('/')}/track?ref={app_record.application_id}"
    subject = f"[NVIDIA CoE × Aditya University] Application Completed & Tracked — {app_record.application_id}"
    text = (
        f"Hello {app_record.full_name},\n\n"
        f"Welcome to the NVIDIA Centre of Excellence × Aditya University application process.\n\n"
        f"Your application has been successfully submitted and your Outlook (.in) email has been verified.\n\n"
        f"Application ID: {app_record.application_id}\n"
        f"Applicant ID / Roll No: {app_record.institutional_id}\n"
        f"Role: {app_record.role} | Department: {app_record.department}\n"
        f"Programme Track: {app_record.programme_track}\n"
        f"Current Status: {app_record.status} (Admin has received your application)\n\n"
        f"Your application is now being tracked. Check live progress anytime at:\n{track_url}\n\n"
        f"You will receive another email once the Administrator manually reviews and approves your programme registration."
    )
    html = _wrap_html(
        "Application Successfully Completed",
        f"Application ID: {app_record.application_id}",
        f"""
        <p>Hello <strong>{escape(app_record.full_name)}</strong>,</p>
        <p>Your institutional Outlook email has been verified and your <strong>NVIDIA Centre of Excellence Programme application</strong> has been successfully completed.</p>
        <div style="margin:18px 0;padding:16px;background:#0b1008;border:1px solid rgba(163,230,53,0.35);border-radius:10px;">
          <div><strong>Application ID:</strong> <span style="color:#a3e635;font-family:monospace;font-size:16px;">{escape(app_record.application_id)}</span></div>
          <div style="margin-top:6px;"><strong>Institutional ID:</strong> {escape(app_record.institutional_id)}</div>
          <div><strong>Role &amp; Department:</strong> {escape(app_record.role)} · {escape(app_record.department)}</div>
          <div><strong>Programme Track:</strong> {escape(app_record.programme_track or 'NVIDIA CoE DGX B200 Programme')}</div>
          <div><strong>Current Stage:</strong> <span style="color:#a3e635;">{escape(app_record.status)}</span> — Admin has received your application</div>
        </div>
        <p>Your application is actively being tracked. You can view your real-time review milestones anytime using your Application ID:</p>
        <p style="margin:18px 0;"><a href="{escape(track_url)}" style="display:inline-block;padding:11px 18px;background:#76b900;color:#0b1006;text-decoration:none;font-weight:700;border-radius:8px;">Track Application ({escape(app_record.application_id)})</a></p>
        <p style="font-size:12px;color:#9eb095;">Once the Administrator completes manual verification and approves your application, you will receive your official Programme Registration Proof email.</p>
        """,
    )
    return send_email(
        app_record.email,
        subject,
        html,
        text,
        kind="application_submitted",
        meta={"application_id": app_record.application_id},
    )


def send_application_status_email(app_record: Any, remarks: str = "") -> dict[str, Any]:
    track_url = f"{settings.APP_PUBLIC_URL.rstrip('/')}/track?ref={app_record.application_id}"
    is_approved = app_record.status == "Approved"
    is_rejected = app_record.status == "Rejected"

    if is_approved:
        subject = f"[NVIDIA CoE × Aditya University] Congratulations! You are officially in — {app_record.application_id}"
        text = (
            f"Congratulations {app_record.full_name}!\n\n"
            f"You are officially in the NVIDIA Centre of Excellence Programme. Your application ({app_record.application_id}) has been manually APPROVED by the Administrator.\n\n"
            f"OFFICIAL PROOF OF PROGRAMME REGISTRATION:\n"
            f"- Application ID: {app_record.application_id}\n"
            f"- Applicant Name: {app_record.full_name}\n"
            f"- Roll No / Faculty ID: {app_record.institutional_id}\n"
            f"- University Outlook Email: {app_record.email}\n"
            f"- Department & Role: {app_record.department} ({app_record.role})\n"
            f"- Programme Track: {app_record.programme_track}\n"
            f"- Approved On: {_format_dt(app_record.reviewed_at)}\n"
            f"- Coordinator Remarks: {remarks or 'Approved for NVIDIA CoE Programme entry'}\n\n"
            f"Please save this email — it serves as your official proof of programme registration.\n"
            f"Track & view proof anytime: {track_url}\n"
        )
        html = _wrap_html(
            "Welcome!",
            f"NVIDIA CoE Programme Approval · Application {app_record.application_id}",
            f"""
            <p>Congratulations <strong>{escape(app_record.full_name)}</strong>,</p>
            <p>You are officially welcomed to the <strong>NVIDIA Centre of Excellence × Aditya University Programme</strong>. Your application has been manually reviewed and approved.</p>
            <div style="margin:22px 0;padding:20px;background:#f7faf6;border:1px solid #dce8d4;border-radius:12px;">
              <div style="font-size:11px;letter-spacing:1.5px;color:#76b900;font-weight:800;text-transform:uppercase;">Official Programme Registration</div>
              <div style="margin-top:12px;"><strong>Application ID:</strong> <span style="color:#76b900;font-family:monospace;font-size:16px;">{escape(app_record.application_id)}</span></div>
              <div><strong>Applicant:</strong> {escape(app_record.full_name)}</div>
              <div><strong>Roll No / Faculty ID:</strong> {escape(app_record.institutional_id)}</div>
              <div><strong>Outlook Email:</strong> {escape(app_record.email)}</div>
              <div><strong>Department &amp; Role:</strong> {escape(app_record.department)} · {escape(app_record.role)}</div>
              <div><strong>Programme Track:</strong> {escape(app_record.programme_track or 'NVIDIA CoE DGX B200 Programme')}</div>
              <div><strong>Approved On:</strong> {escape(_format_dt(app_record.reviewed_at))}</div>
              <div><strong>Coordinator Remarks:</strong> {escape(remarks or 'Approved for NVIDIA CoE Programme entry.')}</div>
            </div>
            <p><strong>Keep this email as your official programme registration proof.</strong></p>
            <p style="margin:22px 0;"><a href="{escape(track_url)}" style="display:inline-block;padding:12px 20px;background:#76b900;color:#101700;text-decoration:none;font-weight:800;border-radius:8px;">View Registration &amp; Tracking</a></p>
            """,
        )
    else:
        status_desc = (
            "Your application was not approved at this time."
            if is_rejected
            else "Your application has progressed to the next review stage."
        )
        subject = f"[NVIDIA CoE × Aditya University] Application Update ({app_record.status}) — {app_record.application_id}"
        text = (
            f"Hello {app_record.full_name},\n\n"
            f"{status_desc}\n\n"
            f"Application ID: {app_record.application_id}\n"
            f"Current Status: {app_record.status}\n"
            f"Remarks: {remarks or 'Updated by NVIDIA CoE Admin'}\n\n"
            f"Track live progress: {track_url}\n"
        )
        html = _wrap_html(
            f"Application Status: {app_record.status}",
            f"Application ID: {app_record.application_id}",
            f"""
            <p>Hello <strong>{escape(app_record.full_name)}</strong>,</p>
            <p>{escape(status_desc)}</p>
            <div style="margin:18px 0;padding:16px;background:#0b1008;border:1px solid rgba(163,230,53,0.35);border-radius:10px;">
              <div><strong>Application ID:</strong> <span style="color:#a3e635;font-family:monospace;">{escape(app_record.application_id)}</span></div>
              <div style="margin-top:6px;"><strong>Current Status:</strong> {escape(app_record.status)}</div>
              <div><strong>Coordinator Remarks:</strong> {escape(remarks or 'Your application is currently on process.')}</div>
            </div>
            <p><a href="{escape(track_url)}" style="display:inline-block;padding:10px 16px;background:#76b900;color:#0b1006;text-decoration:none;font-weight:700;border-radius:8px;">Track Application Progress</a></p>
            """,
        )

    return send_email(
        app_record.email,
        subject,
        html,
        text,
        kind="application_approved" if is_approved else "application_status",
        meta={"application_id": app_record.application_id, "status": app_record.status},
    )
