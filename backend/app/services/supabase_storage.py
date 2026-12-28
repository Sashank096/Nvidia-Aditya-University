from urllib.parse import quote

import httpx

from ..config import settings


class SupabaseStorageError(Exception):
    pass


def is_configured() -> bool:
    return bool(
        settings.SUPABASE_URL
        and settings.SUPABASE_SERVICE_ROLE_KEY
        and settings.SUPABASE_STORAGE_BUCKET
    )


def _base_url() -> str:
    return f"{settings.SUPABASE_URL.rstrip('/')}/storage/v1"


def _headers() -> dict[str, str]:
    key = settings.SUPABASE_SERVICE_ROLE_KEY
    return {"apikey": key, "Authorization": f"Bearer {key}"}


def _request(method: str, path: str, **kwargs) -> httpx.Response:
    headers = _headers()
    headers.update(kwargs.pop("headers", {}))
    try:
        response = httpx.request(
            method,
            f"{_base_url()}{path}",
            headers=headers,
            timeout=30,
            **kwargs,
        )
        response.raise_for_status()
        return response
    except httpx.HTTPError as exc:
        raise SupabaseStorageError("Supabase Storage request failed.") from exc


def create_signed_upload_url(object_key: str) -> str:
    bucket = quote(settings.SUPABASE_STORAGE_BUCKET, safe="")
    key = quote(object_key, safe="/")
    response = _request(
        "POST",
        f"/object/upload/sign/{bucket}/{key}",
        headers={"x-upsert": "false"},
    )
    try:
        result = response.json()
    except ValueError as exc:
        raise SupabaseStorageError("Supabase Storage returned an invalid upload response.") from exc
    if not isinstance(result, dict):
        raise SupabaseStorageError("Supabase Storage returned an invalid upload response.")
    signed_path = result.get("url") or result.get("signedURL")
    if not signed_path:
        raise SupabaseStorageError("Supabase Storage did not return an upload URL.")
    if signed_path.startswith("http://") or signed_path.startswith("https://"):
        return signed_path
    if signed_path.startswith("/storage/v1/"):
        return f"{settings.SUPABASE_URL.rstrip('/')}{signed_path}"
    return f"{_base_url()}{signed_path}"


def public_object_url(object_key: str) -> str:
    bucket = quote(settings.SUPABASE_STORAGE_BUCKET, safe="")
    key = quote(object_key, safe="/")
    return f"{_base_url()}/object/public/{bucket}/{key}"


def verify_object(object_key: str, expected_size: int) -> None:
    bucket = quote(settings.SUPABASE_STORAGE_BUCKET, safe="")
    key = quote(object_key, safe="/")
    response = _request("GET", f"/object/info/{bucket}/{key}")
    try:
        metadata = response.json()
    except ValueError as exc:
        raise SupabaseStorageError("Supabase Storage returned invalid file metadata.") from exc
    if not isinstance(metadata, dict):
        raise SupabaseStorageError("Supabase Storage returned invalid file metadata.")
    stored_size = (metadata.get("metadata") or {}).get("size")
    if stored_size is not None and int(stored_size) != expected_size:
        raise SupabaseStorageError("Uploaded file size does not match the requested upload.")


def delete_object(object_key: str) -> None:
    bucket = quote(settings.SUPABASE_STORAGE_BUCKET, safe="")
    _request("DELETE", f"/object/{bucket}", json={"prefixes": [object_key]})
