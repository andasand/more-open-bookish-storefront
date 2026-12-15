"""Local teaching app: relational data, signed tokens, atomic orders."""
import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
from contextlib import asynccontextmanager, contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated

import jwt
from fastapi import Depends, FastAPI, Header, HTTPException, Response
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

DB_PATH = os.environ.get('SHOP_DB', 'shop.sqlite3')
SECRET = os.environ.get('SHOP_SECRET')
if not SECRET or len(SECRET) < 32:
    raise RuntimeError('Set SHOP_SECRET to a random value of at least 32 characters.')
ADMIN = os.environ.get('SHOP_ADMIN', '')
BASE = Path(__file__).parent

@contextmanager
def connect():
    db = sqlite3.connect(DB_PATH, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    try:
        yield db
    finally:
        db.close()

def initialize():
    with connect() as db:
        db.executescript('''
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS products (
          id INTEGER PRIMARY KEY, name TEXT NOT NULL,
          price_cents INTEGER NOT NULL CHECK(price_cents >= 0),
          stock_quantity INTEGER NOT NULL CHECK(stock_quantity >= 0));
        CREATE TABLE IF NOT EXISTS orders (
          id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          status TEXT NOT NULL DEFAULT 'placed'
            CHECK(status IN ('placed','processing','shipped','completed','cancelled')),
          total_cents INTEGER NOT NULL, request_key TEXT NOT NULL,
          request_hash TEXT NOT NULL, UNIQUE(user_id, request_key));
        CREATE TABLE IF NOT EXISTS order_items (
          order_id INTEGER REFERENCES orders(id),
          product_id INTEGER REFERENCES products(id),
          quantity INTEGER NOT NULL CHECK(quantity > 0),
          unit_price_cents INTEGER NOT NULL,
          PRIMARY KEY(order_id, product_id));
        ''')
        # Additive migrations preserve existing learning-store data.
        for table, column, definition in [
          ('users','display_name',"TEXT NOT NULL DEFAULT ''"),
          ('users','email',"TEXT NOT NULL DEFAULT ''"),
          ('products','category',"TEXT NOT NULL DEFAULT 'Everyday'"),
          ('products','description',"TEXT NOT NULL DEFAULT ''"),
          ('products','art',"TEXT NOT NULL DEFAULT 'notebook'")]:
            columns={row['name'] for row in db.execute(f'PRAGMA table_info({table})')}
            if column not in columns:
                db.execute(f'ALTER TABLE {table} ADD COLUMN {column} {definition}')
        db.executescript('''
        CREATE TABLE IF NOT EXISTS customer_notes (
          id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES users(id),
          author_id INTEGER NOT NULL REFERENCES users(id),
          body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
        CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
        CREATE INDEX IF NOT EXISTS idx_notes_customer ON customer_notes(customer_id);
        ''')
        if db.execute('SELECT COUNT(*) FROM products').fetchone()[0] == 0:
            db.executemany('INSERT INTO products(name,price_cents,stock_quantity) VALUES(?,?,?)',
                           [('Notebook', 750, 20), ('Mug', 1250, 5), ('Toaster', 3500, 0)])
        db.commit()

@asynccontextmanager
async def lifespan(app):
    initialize()
    yield

app = FastAPI(title='Open Book Store and Customer Desk', lifespan=lifespan)
app.mount('/static', StaticFiles(directory=BASE/'static'), name='static')

class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=40, pattern=r'^[A-Za-z0-9_]+$')
    password: str = Field(min_length=12, max_length=128)

class Item(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100, strict=True)

class OrderRequest(BaseModel):
    items: list[Item] = Field(min_length=1, max_length=100)

class Profile(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)
    email: str = Field(default='', max_length=254, pattern=r'^$|^[^\s@]+@[^\s@]+\.[^\s@]+$')

class CustomerNote(BaseModel):
    body: str = Field(min_length=1, max_length=2000)

class Product(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price_cents: int = Field(ge=0, strict=True)
    stock_quantity: int = Field(ge=0, strict=True)
    category: str = Field(default='Everyday', min_length=1, max_length=40)
    description: str = Field(default='', max_length=1000)
    art: str = Field(default='notebook', pattern=r'^(notebook|mug|lamp|tote|bottle|tray|pen|toaster)$')

class StatusUpdate(BaseModel):
    status: str

# scrypt is deliberately expensive; salts are unique to each stored password.
def hash_password(password):
    salt = secrets.token_bytes(16)
    value = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1)
    return base64.b64encode(salt + value).decode()

def valid_password(password, stored):
    raw = base64.b64decode(stored)
    actual = hashlib.scrypt(password.encode(), salt=raw[:16], n=16384, r=8, p=1)
    return hmac.compare_digest(raw[16:], actual)

DUMMY_HASH = hash_password(secrets.token_urlsafe(24))
bearer = HTTPBearer(auto_error=False)

def current_user(auth: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
    if not auth:
        raise HTTPException(401, 'Sign in required', headers={'WWW-Authenticate':'Bearer'})
    try:
        claims = jwt.decode(auth.credentials, SECRET, algorithms=['HS256'],
                            issuer='unit5-shop', audience='shop-client',
                            options={'require':['sub','exp','iss','aud']})
        with connect() as db:
            user = db.execute('SELECT id,username,display_name,email FROM users WHERE id=?',
                              (int(claims['sub']),)).fetchone()
        if not user:
            raise ValueError()
        result=dict(user)
        result['is_admin']=bool(ADMIN and user['username']==ADMIN)
        return result
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise HTTPException(401, 'Invalid or expired token', headers={'WWW-Authenticate':'Bearer'})

def administrator(user=Depends(current_user)):
    if not ADMIN or user['username'] != ADMIN:
        raise HTTPException(403, 'Administrator required')
    return user

@app.get('/')
def home():
    return FileResponse(BASE/'static'/'index.html')

@app.post('/api/register', status_code=201)
def register(body: Credentials):
    if ADMIN and body.username == ADMIN:
        raise HTTPException(403, 'Reserved operator account')
    # SHOP_ADMIN must be provisioned only in a trusted deployment, not an open public signup.
    with connect() as db:
        try:
            row = db.execute('INSERT INTO users(username,password_hash) VALUES(?,?)',
                             (body.username, hash_password(body.password)))
            db.commit()
            return {'id':row.lastrowid, 'username':body.username}
        except sqlite3.IntegrityError:
            raise HTTPException(409, 'Username unavailable')

@app.post('/api/token')
def token(body: Credentials, response: Response):
    with connect() as db:
        user = db.execute('SELECT * FROM users WHERE username=?',(body.username,)).fetchone()
    verified = valid_password(body.password, user['password_hash'] if user else DUMMY_HASH)
    if not user or not verified:
        raise HTTPException(401, 'Incorrect username or password')
    now = datetime.now(timezone.utc)
    value = jwt.encode({'sub':str(user['id']), 'iat':now, 'exp':now+timedelta(minutes=15),
                        'iss':'unit5-shop', 'aud':'shop-client'}, SECRET, algorithm='HS256')
    response.headers['Cache-Control'] = 'no-store'
    return {'access_token':value, 'token_type':'bearer'}

@app.get('/api/me')
def me(response: Response, user=Depends(current_user)):
    response.headers['Cache-Control'] = 'no-store'
    return user

@app.get('/api/products')
def products(response: Response, if_none_match: str | None = Header(default=None)):
    with connect() as db:
        rows = [dict(r) for r in db.execute('SELECT * FROM products ORDER BY name')]
    tag = '"'+hashlib.sha256(json.dumps(rows,sort_keys=True).encode()).hexdigest()+'"'
    headers = {'Cache-Control':'public, max-age=30', 'ETag':tag}
    if if_none_match == tag:
        return Response(status_code=304, headers=headers)
    response.headers.update(headers)
    return rows

@app.post('/api/products', status_code=201, dependencies=[Depends(administrator)])
def create_product(body: Product):
    with connect() as db:
        row = db.execute('INSERT INTO products(name,price_cents,stock_quantity,category,description,art) VALUES(?,?,?,?,?,?)',
                         (body.name,body.price_cents,body.stock_quantity,body.category,body.description,body.art))
        db.commit()
        return {'id':row.lastrowid, **body.model_dump()}

@app.put('/api/products/{product_id}', dependencies=[Depends(administrator)])
def update_product(product_id: int, body: Product):
    with connect() as db:
        row = db.execute('UPDATE products SET name=?,price_cents=?,stock_quantity=?,category=?,description=?,art=? WHERE id=?',
                         (body.name,body.price_cents,body.stock_quantity,body.category,body.description,body.art,product_id))
        if not row.rowcount:
            raise HTTPException(404, 'Product not found')
        db.commit()
        return {'id':product_id, **body.model_dump()}

@app.post('/api/orders', status_code=201)
def place_order(body: OrderRequest, response: Response,
                idempotency_key: Annotated[str, Header(min_length=8,max_length=80)],
                user=Depends(current_user)):
    counts = {}
    for item in body.items:
        counts[item.product_id] = counts.get(item.product_id, 0) + item.quantity
    fingerprint = hashlib.sha256(json.dumps(counts, sort_keys=True).encode()).hexdigest()
    with connect() as db:
        try:
            # SQLite serializes writers here; production PostgreSQL uses row locks or conditional updates.
            db.execute('BEGIN IMMEDIATE')
            prior = db.execute('SELECT * FROM orders WHERE user_id=? AND request_key=?',
                               (user['id'],idempotency_key)).fetchone()
            if prior:
                if prior['request_hash'] != fingerprint:
                    raise HTTPException(409, 'Key already used for different items')
                response.status_code = 200
                response.headers['Cache-Control'] = 'no-store'
                return dict(prior)
            total, lines = 0, []
            for pid, quantity in counts.items():
                p = db.execute('SELECT * FROM products WHERE id=?',(pid,)).fetchone()
                if not p:
                    raise HTTPException(404, 'Product not found')
                changed = db.execute('UPDATE products SET stock_quantity=stock_quantity-? '
                                     'WHERE id=? AND stock_quantity>=?',(quantity,pid,quantity))
                if not changed.rowcount:
                    raise HTTPException(409, 'Insufficient stock')
                total += p['price_cents'] * quantity
                lines.append((pid,quantity,p['price_cents']))
            row = db.execute('INSERT INTO orders(user_id,total_cents,request_key,request_hash) '
                             'VALUES(?,?,?,?)',(user['id'],total,idempotency_key,fingerprint))
            oid = row.lastrowid
            db.executemany('INSERT INTO order_items VALUES(?,?,?,?)',
                           [(oid,*line) for line in lines])
            result = dict(db.execute('SELECT * FROM orders WHERE id=?',(oid,)).fetchone())
            db.commit()
            response.headers['Cache-Control'] = 'no-store'
            return result
        except Exception:
            db.rollback()
            raise

@app.get('/api/orders')
def list_orders(response: Response, user=Depends(current_user)):
    response.headers['Cache-Control'] = 'no-store'
    with connect() as db:
        return [dict(r) for r in db.execute('''
          SELECT o.id AS order_id,o.created_at,o.status,p.name,
                 oi.quantity AS quantity_ordered,
                 p.stock_quantity AS quantity_available,
                 oi.unit_price_cents, o.total_cents
          FROM orders o JOIN order_items oi ON oi.order_id=o.id
          JOIN products p ON p.id=oi.product_id
          WHERE o.user_id=? ORDER BY o.created_at DESC,o.id DESC,p.name
        ''',(user['id'],))]

@app.patch('/api/orders/{order_id}/status', dependencies=[Depends(administrator)])
def update_status(order_id: int, body: StatusUpdate):
    transitions = {'placed':{'processing','cancelled'}, 'processing':{'shipped','cancelled'},
                   'shipped':{'completed'}, 'completed':set(), 'cancelled':set()}
    with connect() as db:
        try:
            db.execute('BEGIN IMMEDIATE')
            order = db.execute('SELECT * FROM orders WHERE id=?',(order_id,)).fetchone()
            if not order:
                raise HTTPException(404, 'Order not found')
            if body.status not in transitions[order['status']]:
                raise HTTPException(409, 'Invalid status transition')
            if body.status == 'cancelled':
                for item in db.execute('SELECT * FROM order_items WHERE order_id=?',(order_id,)):
                    db.execute('UPDATE products SET stock_quantity=stock_quantity+? WHERE id=?',
                               (item['quantity'],item['product_id']))
            db.execute('UPDATE orders SET status=? WHERE id=?',(body.status,order_id))
            db.commit()
            return {'id':order_id, 'status':body.status}
        except Exception:
            db.rollback()
            raise


@app.middleware('http')
async def response_headers(request, call_next):
    response=await call_next(request)
    response.headers['X-Content-Type-Options']='nosniff'
    response.headers['Referrer-Policy']='same-origin'
    if request.url.path.startswith('/api/') and request.url.path!='/api/products':
        response.headers['Cache-Control']='no-store'
    return response

@app.patch('/api/me')
def update_profile(body: Profile, user=Depends(current_user)):
    if not body.display_name.strip():
        raise HTTPException(422,'Enter a name')
    with connect() as db:
        db.execute('UPDATE users SET display_name=?,email=? WHERE id=?',
                   (body.display_name.strip(),body.email.strip(),user['id']))
        db.commit()
    return {**user, 'display_name':body.display_name.strip(), 'email':body.email.strip()}

@app.post('/api/orders/{order_id}/cancel')
def cancel_own_order(order_id: int, user=Depends(current_user)):
    with connect() as db:
        row=db.execute('SELECT user_id FROM orders WHERE id=?',(order_id,)).fetchone()
        if not row or row['user_id']!=user['id']:
            raise HTTPException(404,'Order not found')
    return update_status(order_id, StatusUpdate(status='cancelled'))

@app.get('/api/admin/overview')
def crm_overview(user=Depends(administrator)):
    with connect() as db:
        customers=db.execute('SELECT COUNT(*) FROM users WHERE username!=?',(ADMIN,)).fetchone()[0]
        order=db.execute("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN status!='cancelled' THEN total_cents ELSE 0 END),0) AS value_cents, SUM(CASE WHEN status IN ('placed','processing') THEN 1 ELSE 0 END) AS open_orders FROM orders").fetchone()
        return {'customers':customers,**dict(order),'open_orders':order['open_orders'] or 0}

@app.get('/api/admin/customers')
def crm_customers(user=Depends(administrator)):
    with connect() as db:
        return [dict(row) for row in db.execute("""
          SELECT u.id,u.username,u.display_name,u.email,
            COALESCE(t.order_count,0) AS order_count,
            COALESCE(t.spent_cents,0) AS spent_cents,t.last_order,
            (SELECT COUNT(*) FROM customer_notes n WHERE n.customer_id=u.id) AS note_count
          FROM users u LEFT JOIN (
            SELECT user_id,COUNT(*) AS order_count,MAX(created_at) AS last_order,
              SUM(CASE WHEN status!='cancelled' THEN total_cents ELSE 0 END) AS spent_cents
            FROM orders GROUP BY user_id
          ) t ON t.user_id=u.id
          WHERE u.username!=? ORDER BY u.id DESC
        """,(ADMIN,))]

@app.get('/api/admin/customers/{customer_id}')
def crm_customer(customer_id: int, user=Depends(administrator)):
    with connect() as db:
        customer=db.execute('SELECT id,username,display_name,email FROM users WHERE id=? AND username!=?',(customer_id,ADMIN)).fetchone()
        if not customer:
            raise HTTPException(404,'Customer not found')
        notes=[dict(r) for r in db.execute('SELECT n.id,n.body,n.created_at,u.username AS author FROM customer_notes n JOIN users u ON u.id=n.author_id WHERE n.customer_id=? ORDER BY n.id DESC',(customer_id,))]
        orders=[dict(r) for r in db.execute('SELECT id,created_at,status,total_cents FROM orders WHERE user_id=? ORDER BY id DESC',(customer_id,))]
        return {**dict(customer),'notes':notes,'orders':orders}

@app.post('/api/admin/customers/{customer_id}/notes',status_code=201)
def crm_note(customer_id: int, body: CustomerNote, user=Depends(administrator)):
    text=body.body.strip()
    if not text:
        raise HTTPException(422,'Write a note first')
    with connect() as db:
        if not db.execute('SELECT id FROM users WHERE id=? AND username!=?',(customer_id,ADMIN)).fetchone():
            raise HTTPException(404,'Customer not found')
        row=db.execute('INSERT INTO customer_notes(customer_id,author_id,body) VALUES(?,?,?)',(customer_id,user['id'],text))
        db.commit()
        return {'id':row.lastrowid,'body':text}

@app.get('/api/admin/orders')
def crm_orders(user=Depends(administrator)):
    with connect() as db:
        return [dict(r) for r in db.execute('SELECT o.id,o.created_at,o.status,o.total_cents,u.username,u.display_name FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.id DESC')]
