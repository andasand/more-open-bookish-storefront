"""Launch a local learning store with synthetic demo accounts and a persisted secret."""
import os, secrets
from pathlib import Path
ROOT=Path(__file__).parent
local=ROOT/'.local';local.mkdir(exist_ok=True)
key=local/'secret'
if not os.environ.get('SHOP_SECRET'):
    if not key.exists():
        key.write_text(secrets.token_urlsafe(48));key.chmod(0o600)
    os.environ['SHOP_SECRET']=key.read_text().strip()
os.environ.setdefault('SHOP_DB',str(local/'store.sqlite3'))
os.environ.setdefault('SHOP_ADMIN','store_manager')
import main
from catalog import CATALOG
main.initialize()
with main.connect() as db:
    if db.execute('SELECT COUNT(*) FROM products').fetchone()[0]==3 and not db.execute('SELECT id FROM orders LIMIT 1').fetchone():
        db.execute('DELETE FROM products')
        db.executemany('INSERT INTO products(name,price_cents,stock_quantity,category,description,art) VALUES(?,?,?,?,?,?)',CATALOG)
    for username,name,email in [('shopper','Alex Morgan','alex@example.test'),('store_manager','Store Manager','manager@example.test')]:
        if not db.execute('SELECT id FROM users WHERE username=?',(username,)).fetchone():
            db.execute('INSERT INTO users(username,password_hash,display_name,email) VALUES(?,?,?,?)',
                       (username,main.hash_password('LearningStore2026!'),name,email))
    db.commit()
if __name__=='__main__':
    import uvicorn
    uvicorn.run(main.app,host=os.environ.get('HOST','127.0.0.1'),port=int(os.environ.get('PORT','3000')))
