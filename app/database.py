"""SQLite data access layer for the customer support agent.

Provides database initialization, connection handling, and data access
functions. All queries use parameterized inputs to prevent SQL injection.
"""

import logging
import os
import sqlite3
from typing import Any, Dict, List, Optional

from app.config import DATABASE_PATH

logger = logging.getLogger(__name__)


def get_connection() -> sqlite3.Connection:
    """Open and configure a SQLite database connection."""
    parent = os.path.dirname(DATABASE_PATH)
    if parent:
        os.makedirs(parent, exist_ok=True)
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def _table_columns(conn: sqlite3.Connection, table: str) -> List[str]:
    rows = conn.execute(f"PRAGMA table_info({table})").fetchall()
    return [row[1] for row in rows]


def init_db() -> None:
    """Initialize the database schema if tables do not exist."""
    conn = get_connection()
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS customers (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                phone TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY,
                customer_id INTEGER NOT NULL REFERENCES customers(id),
                product TEXT NOT NULL,
                status TEXT NOT NULL,
                total REAL NOT NULL,
                shipping_address TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        if "shipping_address" not in _table_columns(conn, "orders"):
            conn.execute("ALTER TABLE orders ADD COLUMN shipping_address TEXT;")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS tickets (
                id INTEGER PRIMARY KEY,
                customer_id INTEGER NOT NULL REFERENCES customers(id),
                subject TEXT NOT NULL,
                description TEXT,
                status TEXT NOT NULL DEFAULT 'open',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS refunds (
                id INTEGER PRIMARY KEY,
                order_id INTEGER NOT NULL REFERENCES orders(id),
                reason TEXT,
                status TEXT NOT NULL DEFAULT 'requested',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        conn.commit()
    except sqlite3.Error:
        logger.exception("Failed to initialize database schema")
        raise
    finally:
        conn.close()


def get_customer_by_email(email: str) -> Optional[Dict[str, Any]]:
    """Retrieve customer record matching the given email address."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            "SELECT id, name, email, phone, created_at FROM customers WHERE email = ?",
            (email,),
        )
        row = cursor.fetchone()
        return dict(row) if row else None
    except sqlite3.Error:
        logger.exception("DB error looking up customer by email")
        raise
    finally:
        conn.close()


def get_orders_for_customer(customer_id: int) -> List[Dict[str, Any]]:
    """Retrieve all orders placed by a specific customer, newest first."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            """
            SELECT id, customer_id, product, status, total, shipping_address, created_at
            FROM orders WHERE customer_id = ? ORDER BY created_at DESC, id DESC
            """,
            (customer_id,),
        )
        return [dict(row) for row in cursor.fetchall()]
    except sqlite3.Error:
        logger.exception("DB error listing orders for customer_id=%s", customer_id)
        raise
    finally:
        conn.close()


def get_order_status(order_id: int) -> Optional[Dict[str, Any]]:
    """Retrieve the status and details of a single order by order ID."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            """
            SELECT id, customer_id, product, status, total, shipping_address, created_at
            FROM orders WHERE id = ?
            """,
            (order_id,),
        )
        row = cursor.fetchone()
        return dict(row) if row else None
    except sqlite3.Error:
        logger.exception("DB error fetching order_id=%s", order_id)
        raise
    finally:
        conn.close()


def update_order_address(order_id: int, new_address: str) -> Optional[Dict[str, Any]]:
    """Update shipping address for an order and return the updated row."""
    conn = get_connection()
    try:
        conn.execute(
            "UPDATE orders SET shipping_address = ? WHERE id = ?",
            (new_address, order_id),
        )
        conn.commit()
        cursor = conn.execute(
            """
            SELECT id, customer_id, product, status, total, shipping_address, created_at
            FROM orders WHERE id = ?
            """,
            (order_id,),
        )
        row = cursor.fetchone()
        return dict(row) if row else None
    except sqlite3.Error:
        logger.exception("DB error updating address for order_id=%s", order_id)
        raise
    finally:
        conn.close()


def create_refund(order_id: int, reason: Optional[str]) -> Dict[str, Any]:
    """Record a refund request and mark the order as refund_requested."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            "INSERT INTO refunds (order_id, reason) VALUES (?, ?)",
            (order_id, reason),
        )
        conn.execute(
            "UPDATE orders SET status = ? WHERE id = ?",
            ("refund_requested", order_id),
        )
        conn.commit()
        refund_id = cursor.lastrowid
        cursor = conn.execute(
            "SELECT id, order_id, reason, status, created_at FROM refunds WHERE id = ?",
            (refund_id,),
        )
        row = cursor.fetchone()
        return dict(row)
    except sqlite3.Error:
        logger.exception("DB error creating refund for order_id=%s", order_id)
        raise
    finally:
        conn.close()


def create_ticket(
    customer_id: int, subject: str, description: Optional[str]
) -> Dict[str, Any]:
    """Create a new support ticket and return the created record."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            "INSERT INTO tickets (customer_id, subject, description) VALUES (?, ?, ?)",
            (customer_id, subject, description),
        )
        conn.commit()
        new_id = cursor.lastrowid
        cursor = conn.execute(
            "SELECT id, customer_id, subject, description, status, created_at FROM tickets WHERE id = ?",
            (new_id,),
        )
        row = cursor.fetchone()
        return dict(row)
    except sqlite3.Error:
        logger.exception("DB error creating ticket for customer_id=%s", customer_id)
        raise
    finally:
        conn.close()


def get_tickets_for_customer(customer_id: int) -> List[Dict[str, Any]]:
    """Retrieve all support tickets for a customer, newest first."""
    conn = get_connection()
    try:
        cursor = conn.execute(
            """
            SELECT id, customer_id, subject, description, status, created_at
            FROM tickets WHERE customer_id = ? ORDER BY created_at DESC, id DESC
            """,
            (customer_id,),
        )
        return [dict(row) for row in cursor.fetchall()]
    except sqlite3.Error:
        logger.exception("DB error listing tickets for customer_id=%s", customer_id)
        raise
    finally:
        conn.close()


def _customer_count() -> int:
    conn = get_connection()
    try:
        row = conn.execute("SELECT COUNT(*) FROM customers").fetchone()
        return int(row[0]) if row else 0
    except sqlite3.Error:
        logger.exception("DB error counting customers")
        raise
    finally:
        conn.close()


def load_seed() -> None:
    """Load sample seed data into the database if it has no customers yet."""
    init_db()
    try:
        if _customer_count() > 0:
            logger.info("Database already has customers; skipping seed")
            return
    except sqlite3.Error:
        raise

    seed_path = os.path.join(os.path.dirname(__file__), "..", "data", "seed.sql")
    if not os.path.isfile(seed_path):
        logger.warning("Seed file not found at %s", seed_path)
        return

    with open(seed_path, "r", encoding="utf-8") as f:
        sql_text = f.read()

    conn = get_connection()
    try:
        conn.executescript(sql_text)
        logger.info("Loaded sample customers and orders from seed.sql")
    except sqlite3.Error:
        logger.exception("Failed to load seed data")
        raise
    finally:
        conn.close()
