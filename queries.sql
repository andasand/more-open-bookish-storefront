-- Query 1: all products, including products with zero stock.
SELECT id, name, price_cents / 100.0 AS price,
       stock_quantity,
       CASE WHEN stock_quantity > 0 THEN 'In stock'
            ELSE 'Out of stock' END AS availability
FROM products
ORDER BY name;

-- Query 2: bind :user_id from the authenticated identity.
SELECT o.id AS order_id, o.created_at, o.status,
       p.name, oi.quantity AS quantity_ordered,
       p.stock_quantity AS quantity_available,
       oi.unit_price_cents / 100.0 AS price_at_purchase
FROM orders AS o
JOIN order_items AS oi ON oi.order_id = o.id
JOIN products AS p ON p.id = oi.product_id
WHERE o.user_id = :user_id
ORDER BY o.created_at DESC, o.id DESC, p.name;
