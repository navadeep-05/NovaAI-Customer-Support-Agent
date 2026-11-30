-- NovaMart sample customer data. Safe to re-run with INSERT OR IGNORE.

-- Customers (registered NovaMart accounts)
INSERT OR IGNORE INTO customers (id, name, email, phone) VALUES
    (1, 'Asha Rao',    'asha@novamart.in',  '+91-9000000001'),
    (2, 'Ravi Kumar',  'ravi@novamart.in',  '+91-9000000002'),
    (3, 'Meena Iyer',  'meena@novamart.in', NULL);

-- Orders (NovaMart electronics orders)
INSERT OR IGNORE INTO orders (id, customer_id, product, status, total, created_at) VALUES
    (1, 1, 'Wireless Headphones',    'delivered',   2499.00, '2026-01-10 10:00:00'),
    (2, 1, 'Phone Case',             'shipped',      599.00, '2026-02-15 09:30:00'),
    (3, 2, 'Smart Watch',            'processing',  8999.00, '2026-03-01 14:20:00'),
    (4, 2, 'Mechanical Keyboard',    'delivered',   1299.00, '2026-03-05 11:45:00'),
    (5, 3, 'Laptop Stand',           'cancelled',   1850.00, '2026-03-10 16:00:00'),
    (6, 1, 'USB-C Hub 7-in-1',       'delivered',   1199.00, '2026-04-02 08:00:00'),
    (7, 2, 'Noise-Cancelling Earbuds','delivered',  3499.00, '2026-04-18 13:15:00');

-- Support Tickets
INSERT OR IGNORE INTO tickets (id, customer_id, subject, description, status, created_at) VALUES
    (1, 1, 'Headphones left ear not working',      'Left earbud has no sound since day one.',                      'open',     '2026-02-20 12:00:00'),
    (2, 2, 'Refund for cancelled Smart Watch',     'Order #3 was cancelled but refund not received yet.',          'resolved', '2026-03-03 08:15:00'),
    (3, 3, 'Laptop Stand arrived damaged',         'The package was dented and the stand is bent at the hinge.',  'open',     '2026-03-12 10:30:00');
