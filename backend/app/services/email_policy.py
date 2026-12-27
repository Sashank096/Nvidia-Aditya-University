"""Outlook .in institutional email policy validator with DNS MX verification."""
from functools import lru_cache
import dns.resolver
from ..config import settings

BLOCKED_PUBLIC_DOMAINS = {
    "gmail.com",
    "googlemail.com",
    "yahoo.com",
    "yahoo.in",
    "yahoo.co.in",
    "outlook.com",
    "hotmail.com",
    "live.com",
    "msn.com",
    "icloud.com",
    "me.com",
    "proton.me",
    "protonmail.com",
    "rediffmail.com",
    "aol.com",
}


@lru_cache(maxsize=256)
def _domain_uses_outlook_mx(domain: str) -> bool:
    """Resolve MX records for a domain and verify Microsoft 365 / Outlook routing."""
    try:
        answers = dns.resolver.resolve(domain, "MX", lifetime=3.0)
        for rdata in answers:
            exchange = str(rdata.exchange).rstrip(".").lower()
            if (
                exchange.endswith(".mail.protection.outlook.com")
                or exchange.endswith(".outlook.com")
                or "outlook" in exchange
            ):
                return True
        return False
    except Exception:
        return False


def validate_outlook_in_email(email: str) -> tuple[bool, str]:
    """Validate that an email uses an institutional Outlook .in domain (e.g. 25b11aia75@adityauniversity.in)."""
    cleaned = (email or "").strip().lower()
    if "@" not in cleaned or cleaned.count("@") != 1:
        return False, "Enter a valid institutional Outlook (.in) email address."

    local, domain = cleaned.split("@", 1)
    if not local or not domain or "." not in domain:
        return False, "Enter a valid institutional Outlook (.in) email address."

    if not settings.ENFORCE_OUTLOOK_IN_EMAIL:
        return True, "Email policy bypassed by configuration"

    if domain in BLOCKED_PUBLIC_DOMAINS:
        return (
            False,
            f"@{domain} is not permitted. Only institutional Outlook (.in) university emails "
            "(for example, 25b11aia75@adityauniversity.in) are accepted.",
        )

    if not domain.endswith(".in"):
        return (
            False,
            "Only university Outlook (.in) email domains are accepted "
            "(for example, 25b11aia75@adityauniversity.in). Gmail and .com webmail are not allowed.",
        )

    allowed = {
        d.strip().lower()
        for d in (settings.ALLOWED_OUTLOOK_IN_DOMAINS or "").split(",")
        if d.strip()
    }
    if domain in allowed:
        return True, f"Verified institutional Outlook (.in) domain: @{domain}"

    if settings.VERIFY_OUTLOOK_MX and _domain_uses_outlook_mx(domain):
        return True, f"Verified Outlook Microsoft 365 MX routing for @{domain}"

    return (
        False,
        f"@{domain} does not resolve to an Outlook / Microsoft 365 university mail service. "
        "Please sign in with your Aditya University Outlook (.in) email (e.g., 25b11aia75@adityauniversity.in).",
    )
