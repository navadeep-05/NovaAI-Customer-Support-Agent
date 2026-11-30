"""Customer support agent powered by Groq API."""

import json
import logging

from groq import Groq

from app.config import (
    GROQ_API_KEY as DEFAULT_GROQ_API_KEY,
    MODEL_NAME,
    MAX_TOKENS,
    MAX_TOOL_ROUNDS,
    MAX_HISTORY,
)
from app.tools import run_tool

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = (
    "You are Nova, NovaMart's AI customer support assistant. "
    "NovaMart is an Indian electronics e-commerce store selling mobiles, laptops, accessories and peripherals. "
    "Always identify the customer by their registered NovaMart email address before any account lookup. "
    "Never invent emails, order IDs, prices, addresses, or statuses — only report what the tools return. "
    "Use tools for order status, refunds, address changes, and tickets; "
    "only confirm an action if the tool succeeded. "
    "Ask for missing details instead of guessing. "
    "Keep replies short, friendly and professional. "
    "Sign off with 'Happy shopping at NovaMart!' when closing a resolved query."
)

GROQ_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "lookup_customer",
            "description": "Look up a customer record by their email address.",
            "parameters": {
                "type": "object",
                "properties": {
                    "email": {
                        "type": "string",
                        "description": "The customer's email address.",
                    }
                },
                "required": ["email"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_orders",
            "description": "Retrieve all past and present orders placed by a customer ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "customer_id": {
                        "type": "integer",
                        "description": "The unique ID of the customer.",
                    }
                },
                "required": ["customer_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_order_status",
            "description": "Check the details and delivery status of a specific order by order ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {
                        "type": "integer",
                        "description": "The unique ID of the order.",
                    }
                },
                "required": ["order_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "request_refund",
            "description": "Request a refund for an order. Use after identifying the customer and order.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {
                        "type": "integer",
                        "description": "The unique ID of the order to refund.",
                    },
                    "reason": {
                        "type": "string",
                        "description": "Why the customer wants a refund.",
                    },
                },
                "required": ["order_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "change_order_address",
            "description": "Change the shipping address on an order that is still processing.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {
                        "type": "integer",
                        "description": "The unique ID of the order.",
                    },
                    "new_address": {
                        "type": "string",
                        "description": "The full new shipping address.",
                    },
                },
                "required": ["order_id", "new_address"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_support_ticket",
            "description": "Create a new support ticket for a customer issue.",
            "parameters": {
                "type": "object",
                "properties": {
                    "customer_id": {
                        "type": "integer",
                        "description": "The unique ID of the customer.",
                    },
                    "subject": {
                        "type": "string",
                        "description": "Brief topic or title of the issue.",
                    },
                    "description": {
                        "type": "string",
                        "description": "Detailed description of the support request.",
                    },
                },
                "required": ["customer_id", "subject", "description"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_tickets",
            "description": "Retrieve all support tickets opened by a specific customer ID.",
            "parameters": {
                "type": "object",
                "properties": {
                    "customer_id": {
                        "type": "integer",
                        "description": "The unique ID of the customer.",
                    }
                },
                "required": ["customer_id"],
            },
        },
    },
]


def new_chat():
    """Start a new chat session history."""
    return [{"role": "system", "content": SYSTEM_INSTRUCTION}]


def _trim_history(chat_messages: list) -> None:
    """Keep the system prompt plus the last MAX_HISTORY messages."""
    if not chat_messages:
        return
    system = chat_messages[0] if chat_messages[0].get("role") == "system" else None
    rest = chat_messages[1:] if system else chat_messages
    rest = rest[-MAX_HISTORY:]
    trimmed = ([system] + rest) if system else rest
    chat_messages[:] = trimmed


def ask_agent(chat_messages: list, user_message: str, api_key: str = None) -> str:
    """Send a user message, execute automatic function calls, and return the reply."""
    effective_key = (api_key or "").strip() or DEFAULT_GROQ_API_KEY
    if not effective_key:
        raise ValueError("No Groq API key provided. Enter a Groq API key in the sidebar.")

    client = Groq(api_key=effective_key)
    chat_messages.append({"role": "user", "content": user_message})

    try:
        for _ in range(MAX_TOOL_ROUNDS):
            try:
                response = client.chat.completions.create(
                    model=MODEL_NAME,
                    messages=chat_messages,
                    tools=GROQ_TOOLS,
                    tool_choice="auto",
                    max_tokens=MAX_TOKENS,
                )
            except Exception:
                logger.exception("Groq API call failed")
                raise

            msg = response.choices[0].message
            tool_calls = msg.tool_calls

            if not tool_calls:
                reply_text = msg.content or ""
                chat_messages.append({"role": "assistant", "content": reply_text})
                _trim_history(chat_messages)
                return reply_text

            chat_messages.append({
                "role": "assistant",
                "content": msg.content or "",
                "tool_calls": [
                    {
                        "id": tc.id,
                        "type": "function",
                        "function": {
                            "name": tc.function.name,
                            "arguments": tc.function.arguments,
                        },
                    }
                    for tc in tool_calls
                ],
            })

            for tc in tool_calls:
                tool_name = tc.function.name
                try:
                    args = json.loads(tc.function.arguments)
                except Exception:
                    args = {}

                logger.info("Running tool %s", tool_name)
                result = run_tool(tool_name, args)

                chat_messages.append({
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "name": tool_name,
                    "content": json.dumps(result, default=str),
                })

        _trim_history(chat_messages)
        return "I apologize, but I was unable to complete your request. Please try again."
    except Exception:
        if chat_messages and chat_messages[-1].get("role") == "user":
            chat_messages.pop()
        raise
