import httpx
import pytest
from fastapi import HTTPException

from app.routers import api
from app.schemas import MediaUploadSignIn
from app.services import supabase_storage


def test_signed_upload_url_uses_backend_key_and_storage_path(monkeypatch):
    monkeypatch.setattr(supabase_storage.settings, "SUPABASE_URL", "https://project.supabase.co")
    monkeypatch.setattr(supabase_storage.settings, "SUPABASE_SERVICE_ROLE_KEY", "server-only-key")
    monkeypatch.setattr(supabase_storage.settings, "SUPABASE_STORAGE_BUCKET", "coe-media")
    request_details = {}

    def fake_request(method, url, **kwargs):
        request_details.update(method=method, url=url, **kwargs)
        return httpx.Response(
            200,
            json={"url": "/object/upload/sign/coe-media/media/abc.mp4?token=signed-token"},
            request=httpx.Request(method, url),
        )

    monkeypatch.setattr(supabase_storage.httpx, "request", fake_request)

    signed_url = supabase_storage.create_signed_upload_url("media/abc.mp4")

    assert signed_url == (
        "https://project.supabase.co/storage/v1/object/upload/sign/"
        "coe-media/media/abc.mp4?token=signed-token"
    )
    assert request_details["method"] == "POST"
    assert request_details["headers"]["x-upsert"] == "false"
    assert request_details["headers"]["Authorization"] == "Bearer server-only-key"
    assert "server-only-key" not in signed_url


def test_verify_object_rejects_size_mismatch(monkeypatch):
    monkeypatch.setattr(supabase_storage.settings, "SUPABASE_URL", "https://project.supabase.co")
    monkeypatch.setattr(supabase_storage.settings, "SUPABASE_SERVICE_ROLE_KEY", "server-only-key")
    monkeypatch.setattr(supabase_storage.settings, "SUPABASE_STORAGE_BUCKET", "coe-media")
    monkeypatch.setattr(
        supabase_storage,
        "_request",
        lambda *args, **kwargs: httpx.Response(200, json={"metadata": {"size": 100}}),
    )

    with pytest.raises(supabase_storage.SupabaseStorageError, match="size"):
        supabase_storage.verify_object("media/abc.mp4", 99)


def test_vercel_upload_fails_closed_without_persistent_storage(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setattr(supabase_storage, "is_configured", lambda: False)

    with pytest.raises(HTTPException) as error:
        api.sign_media_upload(
            MediaUploadSignIn(filename="centre-video.mp4", size=100),
            u=object(),
        )

    assert error.value.status_code == 503
    assert "Supabase Storage" in error.value.detail
