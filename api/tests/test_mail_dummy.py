import logging
from unittest.mock import patch

import pytest

from app.mail import send_template


def test_dummy_mode_when_mail_from_blank(monkeypatch, caplog):
    monkeypatch.setenv("DOTHESIS_MAIL_FROM", "")
    from app import settings as settings_mod
    settings_mod._settings = None

    from pathlib import Path
    tpl_dir = Path(settings_mod.__file__).parent / "mail_templates"
    tpl_dir.mkdir(parents=True, exist_ok=True)
    sample = tpl_dir / "_test_dummy.html"
    sample.write_text("<p>Hi {{username}}</p>", encoding="utf-8")
    try:
        with caplog.at_level(logging.WARNING):
            ok = send_template("alice@e.com", "_test_dummy",
                               {"username": "alice"}, "Test")
        assert ok is True
        assert any("alice@e.com" in r.message for r in caplog.records)
    finally:
        sample.unlink(missing_ok=True)


def test_real_mode_calls_ses(monkeypatch):
    monkeypatch.setenv("DOTHESIS_MAIL_FROM", "DoThesis <noreply@x.com>")
    monkeypatch.setenv("DOTHESIS_MAIL", "")
    from app import settings as settings_mod
    settings_mod._settings = None
    # Also reset the cached ses client so it picks up the new region/creds for this test
    from app import mail as mail_mod
    mail_mod._client = None

    from pathlib import Path
    tpl_dir = Path(settings_mod.__file__).parent / "mail_templates"
    tpl_dir.mkdir(parents=True, exist_ok=True)
    sample = tpl_dir / "_test_real.html"
    sample.write_text("<p>Hi {{username}}</p>", encoding="utf-8")
    try:
        with patch("app.mail._ses") as ses_factory:
            client = ses_factory.return_value
            client.send_email.return_value = {"MessageId": "fake-123"}
            ok = send_template("alice@e.com", "_test_real",
                               {"username": "alice"}, "Test")
            assert ok is True
            client.send_email.assert_called_once()
            kwargs = client.send_email.call_args.kwargs
            assert kwargs["FromEmailAddress"] == "DoThesis <noreply@x.com>"
            assert kwargs["Destination"]["ToAddresses"] == ["alice@e.com"]
            assert "Hi alice" in kwargs["Content"]["Simple"]["Body"]["Html"]["Data"]
    finally:
        sample.unlink(missing_ok=True)


@pytest.mark.parametrize("template, locale, expected", [
    ("verify_email", "vi", "Xác nhận email của bạn"),
    ("verify_email", "en", "Confirm your email"),
    ("verify_email", "fr", "Confirm your email"),
    ("reset_password", "vi", "Đặt lại mật khẩu"),
    ("reset_password", "en", "Reset your password"),
])
def test_template_follows_locale(template, locale, expected):
    with patch("app.mail.send_html", return_value=True) as send:
        send_template("alice@e.com", template, {"username": "alice"}, "S", locale=locale)
    assert expected in send.call_args.args[2]


@pytest.mark.parametrize("model", ["SignupRequest", "EmailRequest"])
def test_request_locale_falls_back_to_english(model):
    from app.routers import auth
    body = {"username": "alice", "email": "a@e.com", "password": "supersecret"}
    cls = getattr(auth, model)
    assert cls(**body).locale == "en"
    assert cls(**body, locale="vi").locale == "vi"
    for bad in ("fr", "", None, 1, ["vi"]):
        assert cls(**body, locale=bad).locale == "en"
