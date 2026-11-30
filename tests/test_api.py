"""API validation tests. Run with: pytest"""

from app.main import app


def test_health_ok():
    client = app.test_client()
    rv = client.get("/health")
    assert rv.status_code == 200
    assert rv.get_json()["status"] == "ok"


def test_chat_requires_json():
    client = app.test_client()
    rv = client.post("/chat", data="not-json", content_type="text/plain")
    assert rv.status_code == 400
    assert "error" in rv.get_json()


def test_chat_requires_message():
    client = app.test_client()
    rv = client.post("/chat", json={"session_id": "t1", "message": "  "})
    assert rv.status_code == 400
    assert rv.get_json()["error"]


def test_chat_message_must_be_string():
    client = app.test_client()
    rv = client.post("/chat", json={"message": 123})
    assert rv.status_code == 400
