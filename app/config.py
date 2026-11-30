import logging
import os

from dotenv import load_dotenv

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
# Fast Groq model; override with MODEL_NAME if needed
MODEL_NAME = os.getenv("MODEL_NAME", "llama-3.1-8b-instant")
DATABASE_PATH = os.getenv("DATABASE_PATH", "data/support.db")

MAX_TOKENS = int(os.getenv("MAX_TOKENS", "1024"))
MAX_TOOL_ROUNDS = int(os.getenv("MAX_TOOL_ROUNDS", "3"))
MAX_HISTORY = int(os.getenv("MAX_HISTORY", "8"))
MAX_MESSAGE_LENGTH = int(os.getenv("MAX_MESSAGE_LENGTH", "4000"))
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")


def setup_logging() -> None:
    """Configure process-wide logging once."""
    if logging.getLogger().handlers:
        return
    logging.basicConfig(
        level=getattr(logging, LOG_LEVEL.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
