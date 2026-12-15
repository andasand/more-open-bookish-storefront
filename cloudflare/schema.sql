PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS sandboxes (
 id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 sandbox_id TEXT NOT NULL REFERENCES sandboxes(id) ON DELETE CASCADE,
 username TEXT NOT NULL, password_hash TEXT,
 display_name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
 role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','staff')),
 demo INTEGER NOT NULL DEFAULT 0,
 UNIQUE(sandbox_id,username)
);
CREATE TABLE IF NOT EXISTS products (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 sandbox_id TEXT NOT NULL REFERENCES sandboxes(id) ON DELETE CASCADE,
 name TEXT NOT NULL, price_cents INTEGER NOT NULL CHECK(price_cents>=0),
 stock_quantity INTEGER NOT NULL CHECK(stock_quantity>=0),
 category TEXT NOT NULL, description TEXT NOT NULL, art TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 sandbox_id TEXT NOT NULL REFERENCES sandboxes(id) ON DELETE CASCADE,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 status TEXT NOT NULL DEFAULT 'placed' CHECK(status IN ('placed','processing','shipped','completed','cancelled')),
 total_cents INTEGER NOT NULL DEFAULT 0,
 request_key TEXT NOT NULL, request_hash TEXT NOT NULL,
 UNIQUE(user_id,request_key)
);
CREATE TABLE IF NOT EXISTS order_items (
 order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
 quantity INTEGER NOT NULL CHECK(quantity>0), unit_price_cents INTEGER NOT NULL,
 PRIMARY KEY(order_id,product_id)
);
CREATE TABLE IF NOT EXISTS customer_notes (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 sandbox_id TEXT NOT NULL REFERENCES sandboxes(id) ON DELETE CASCADE,
 customer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tokens (
 token_hash TEXT PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_sandbox ON users(sandbox_id);
CREATE INDEX IF NOT EXISTS idx_products_sandbox ON products(sandbox_id);
CREATE INDEX IF NOT EXISTS idx_orders_sandbox ON orders(sandbox_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_notes_customer ON customer_notes(customer_id);
CREATE INDEX IF NOT EXISTS idx_tokens_user ON tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_sandboxes_expiry ON sandboxes(expires_at);
-- Each line reserves stock within D1's atomic batch, rather than trusting a prior read.
CREATE TRIGGER IF NOT EXISTS reserve_order_stock
BEFORE INSERT ON order_items BEGIN
 UPDATE products SET stock_quantity=stock_quantity-NEW.quantity
 WHERE id=NEW.product_id AND stock_quantity>=NEW.quantity
 AND sandbox_id=(SELECT sandbox_id FROM orders WHERE id=NEW.order_id);
 SELECT CASE WHEN changes()!=1 THEN RAISE(ABORT,'INSUFFICIENT_STOCK') END;
END;
CREATE TRIGGER IF NOT EXISTS validate_order_transition
BEFORE UPDATE OF status ON orders
WHEN NOT (
 (OLD.status='placed' AND NEW.status IN ('processing','cancelled')) OR
 (OLD.status='processing' AND NEW.status IN ('shipped','cancelled')) OR
 (OLD.status='shipped' AND NEW.status='completed')
) BEGIN
 SELECT RAISE(ABORT,'INVALID_STATUS_TRANSITION');
END;
CREATE TRIGGER IF NOT EXISTS restore_cancelled_stock
AFTER UPDATE OF status ON orders
WHEN NEW.status='cancelled' AND OLD.status IN ('placed','processing') BEGIN
 UPDATE products SET stock_quantity=stock_quantity+
  (SELECT quantity FROM order_items WHERE order_id=NEW.id AND product_id=products.id)
 WHERE sandbox_id=NEW.sandbox_id AND id IN
  (SELECT product_id FROM order_items WHERE order_id=NEW.id);
END;
