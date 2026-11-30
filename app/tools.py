"""Tool functions for customer support operations."""

from app.database import (
    get_customer_by_email,
    get_orders_for_customer,
    get_order_status,
    create_ticket,
    get_tickets_for_customer,
    create_refund,
    update_order_address,
)


def lookup_customer(email: str) -> dict:
    """Look up a customer record by their email address."""
    if not email or "@" not in str(email):
        return {"error": "A valid email address is required."}
    customer = get_customer_by_email(str(email).strip())
    if customer is None:
        return {"error": "No customer found with that email."}
    return customer


def list_orders(customer_id: int) -> dict:
    """Retrieve all past and present orders placed by a customer."""
    try:
        cid = int(customer_id)
    except (TypeError, ValueError):
        return {"error": "customer_id must be an integer."}
    orders = get_orders_for_customer(cid)
    return {"orders": orders}


def check_order_status(order_id: int) -> dict:
    """Check the details and delivery status of a specific order."""
    try:
        oid = int(order_id)
    except (TypeError, ValueError):
        return {"error": "order_id must be an integer."}
    order = get_order_status(oid)
    if order is None:
        return {"error": "Order not found."}
    return order


def request_refund(order_id: int, reason: str = "") -> dict:
    """Request a refund for an existing order."""
    try:
        oid = int(order_id)
    except (TypeError, ValueError):
        return {"error": "order_id must be an integer."}
    order = get_order_status(oid)
    if order is None:
        return {"error": "Order not found."}
    status = (order.get("status") or "").lower()
    if status in ("refund_requested", "refunded"):
        return {"error": f"A refund is already {status} for this order."}
    if status == "cancelled":
        return {"error": "Cancelled orders are not eligible for a refund."}
    refund = create_refund(oid, (reason or "").strip() or None)
    refund["order"] = get_order_status(oid)
    return refund


def change_order_address(order_id: int, new_address: str) -> dict:
    """Change the shipping address on an order that has not shipped yet."""
    try:
        oid = int(order_id)
    except (TypeError, ValueError):
        return {"error": "order_id must be an integer."}
    address = (new_address or "").strip()
    if len(address) < 5:
        return {"error": "A valid shipping address is required."}
    order = get_order_status(oid)
    if order is None:
        return {"error": "Order not found."}
    status = (order.get("status") or "").lower()
    if status not in ("processing", "pending"):
        return {
            "error": f"Address cannot be changed because the order is {order.get('status')}."
        }
    updated = update_order_address(oid, address)
    return updated or {"error": "Order not found."}


def create_support_ticket(customer_id: int, subject: str, description: str) -> dict:
    """Create a new support ticket for a customer issue."""
    try:
        cid = int(customer_id)
    except (TypeError, ValueError):
        return {"error": "customer_id must be an integer."}
    subject = (subject or "").strip()
    description = (description or "").strip()
    if not subject:
        return {"error": "subject is required."}
    return create_ticket(cid, subject, description)


def list_tickets(customer_id: int) -> dict:
    """Retrieve all support tickets opened by a specific customer."""
    try:
        cid = int(customer_id)
    except (TypeError, ValueError):
        return {"error": "customer_id must be an integer."}
    tickets = get_tickets_for_customer(cid)
    return {"tickets": tickets}


TOOL_HANDLERS = {
    "lookup_customer": lookup_customer,
    "list_orders": list_orders,
    "check_order_status": check_order_status,
    "request_refund": request_refund,
    "change_order_address": change_order_address,
    "create_support_ticket": create_support_ticket,
    "list_tickets": list_tickets,
}


def run_tool(name: str, args: dict) -> dict:
    """Execute a tool handler by name with supplied arguments."""
    if name not in TOOL_HANDLERS:
        return {"error": f"Unknown tool: {name}"}

    handler = TOOL_HANDLERS[name]
    try:
        return handler(**(args or {}))
    except Exception as e:
        return {"error": f"Tool failed: {str(e)}"}
