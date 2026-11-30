"""Flask web server exposing the support agent through a /chat endpoint."""

import logging

from flask import Flask, request, jsonify
from flask_cors import CORS

from app.config import MAX_MESSAGE_LENGTH, setup_logging
from app.database import load_seed
from app.agent import new_chat, ask_agent

setup_logging()
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

try:
    load_seed()
except Exception:
    logger.exception("Failed to initialize or seed the database")
    raise

sessions = {}


@app.route("/", methods=["GET"])
def home():
    """Health & info endpoint for root deployment check."""
    return jsonify({
        "status": "healthy",
        "service": "Customer Support Agent Backend API",
        "endpoints": {
            "health": "/health",
            "chat": "POST /chat"
        }
    })


@app.route("/health", methods=["GET"])
def health():
    """Simple check that the server is running."""
    return jsonify({"status": "ok"})


def _error(message: str, status: int):
    return jsonify({"error": message}), status


@app.route("/chat", methods=["POST"])
def chat():
    """Handle one customer message.

    Request JSON:
        session_id (str, optional): Identifies the conversation. Defaults to "default".
        message (str, required): The customer's message.
        api_key (str, optional): User-supplied Groq API key from UI.

    Returns:
        JSON with session_id and the agent's reply, or an error with a non-200 status.
    """
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return _error("JSON body with a message field is required.", 400)

    session_id = data.get("session_id", "default")
    if session_id is None or session_id == "":
        session_id = "default"
    session_id = str(session_id)

    message = data.get("message")
    if not isinstance(message, str):
        return _error("message must be a string.", 400)
    message = message.strip()
    if not message:
        return _error("message is required.", 400)
    if len(message) > MAX_MESSAGE_LENGTH:
        return _error(f"message must be at most {MAX_MESSAGE_LENGTH} characters.", 400)

    api_key = data.get("api_key") or ""
    if not isinstance(api_key, str):
        return _error("api_key must be a string.", 400)
    api_key = api_key.strip()

    if session_id not in sessions:
        sessions[session_id] = new_chat()

    try:
        reply = ask_agent(sessions[session_id], message, api_key=api_key)
    except ValueError as exc:
        logger.warning("Chat rejected: %s", exc)
        text = str(exc)
        status = 401 if "API key" in text else 400
        return _error(text, status)
    except Exception as exc:
        sessions.pop(session_id, None)
        logger.exception("Agent error")
        status = getattr(exc, "status_code", None)
        text = str(exc)
        lowered = text.lower()
        if status == 401 or "401" in text or "invalid api key" in lowered or "authentication" in lowered:
            return _error("Invalid or missing Groq API key.", 401)
        if status == 429 or "429" in text or "rate limit" in lowered:
            return _error("Rate limited. Please try again shortly.", 429)
        return _error("The support agent is temporarily unavailable.", 500)

    return jsonify({"session_id": session_id, "reply": reply})


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
