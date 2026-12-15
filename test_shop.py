import os
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

os.environ['SHOP_SECRET']='test-only-secret-'+'x'*40
os.environ['SHOP_ADMIN']='owner'
import main
from fastapi.testclient import TestClient

class ShopTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        main.DB_PATH=str(Path(self.tmp.name)/'test.sqlite3')
        self.client=TestClient(main.app)
        self.client.__enter__()
        self.auth=self.signup('alice')
        self.other=self.signup('bob')
        with main.connect() as db:
            row=db.execute('INSERT INTO users(username,password_hash) VALUES(?,?)',
                           ('owner',main.hash_password('correct-horse-battery')))
            db.commit()
        result=self.client.post('/api/token',json={'username':'owner','password':'correct-horse-battery'})
        self.admin={'Authorization':'Bearer '+result.json()['access_token']}
    def tearDown(self):
        self.client.__exit__(None,None,None)
        self.tmp.cleanup()
    def signup(self,name):
        body={'username':name,'password':'correct-horse-battery'}
        self.assertEqual(self.client.post('/api/register',json=body).status_code,201)
        result=self.client.post('/api/token',json=body)
        self.assertEqual(result.status_code,200)
        return {'Authorization':'Bearer '+result.json()['access_token']}
    def order(self,items,key='request-0001',auth=None):
        return self.client.post('/api/orders',json={'items':items},
                                headers={**(auth or self.auth),'Idempotency-Key':key})
    def test_authentication_and_ownership(self):
        self.assertEqual(self.client.get('/api/me').status_code,401)
        self.assertEqual(self.client.post('/api/token',json={'username':'alice','password':'incorrect-password'}).status_code,401)
        self.assertEqual(self.order([{'product_id':1,'quantity':2}]).status_code,201)
        self.assertEqual(self.client.get('/api/orders',headers=self.other).json(),[])
        self.assertEqual(self.client.get('/api/orders',headers=self.auth).json()[0]['quantity_ordered'],2)
        with main.connect() as db:
            stored=db.execute('SELECT password_hash FROM users WHERE username=?',('alice',)).fetchone()[0]
        self.assertNotIn('correct-horse-battery',stored)
    def test_validation_and_server_pricing(self):
        self.assertEqual(self.order([{'product_id':1,'quantity':0}]).status_code,422)
        self.assertEqual(self.order([{'product_id':1,'quantity':1.5}]).status_code,422)
        result=self.order([{'product_id':1,'quantity':2,'price_cents':1}])
        self.assertEqual(result.status_code,201)
        self.assertEqual(result.json()['total_cents'],1500)
    def test_failed_order_rolls_back_every_line(self):
        result=self.order([{'product_id':1,'quantity':2},{'product_id':3,'quantity':1}])
        self.assertEqual(result.status_code,409)
        with main.connect() as db:
            self.assertEqual(db.execute('SELECT stock_quantity FROM products WHERE id=1').fetchone()[0],20)
            self.assertEqual(db.execute('SELECT COUNT(*) FROM orders').fetchone()[0],0)
    def test_duplicate_retry_and_payload_conflict(self):
        body=[{'product_id':2,'quantity':1}]
        first=self.order(body)
        second=self.order(body)
        self.assertEqual(second.status_code,200)
        self.assertEqual(first.json()['id'],second.json()['id'])
        self.assertEqual(self.order([{'product_id':2,'quantity':2}]).status_code,409)
        with main.connect() as db:
            self.assertEqual(db.execute('SELECT stock_quantity FROM products WHERE id=2').fetchone()[0],4)
    def test_concurrent_orders_do_not_oversell(self):
        with main.connect() as db:
            db.execute('UPDATE products SET stock_quantity=1 WHERE id=2');db.commit()
        def buy(i):return self.order([{'product_id':2,'quantity':1}],key=f'parallel-{i}').status_code
        with ThreadPoolExecutor(max_workers=2) as executor:
            statuses=list(executor.map(buy,[1,2]))
        self.assertEqual(sorted(statuses),[201,409])
    def test_status_and_restock(self):
        oid=self.order([{'product_id':2,'quantity':1}]).json()['id']
        url=f'/api/orders/{oid}/status'
        self.assertEqual(self.client.patch(url,json={'status':'cancelled'},headers=self.other).status_code,403)
        self.assertEqual(self.client.patch(url,json={'status':'completed'},headers=self.admin).status_code,409)
        self.assertEqual(self.client.patch(url,json={'status':'cancelled'},headers=self.admin).status_code,200)
        self.assertEqual(self.client.patch(url,json={'status':'cancelled'},headers=self.admin).status_code,409)
        with main.connect() as db:
            self.assertEqual(db.execute('SELECT stock_quantity FROM products WHERE id=2').fetchone()[0],5)
    def test_product_permissions_and_cache(self):
        p={'name':'Pen','price_cents':250,'stock_quantity':10}
        self.assertEqual(self.client.post('/api/products',json=p,headers=self.auth).status_code,403)
        self.assertEqual(self.client.post('/api/products',json=p,headers=self.admin).status_code,201)
        first=self.client.get('/api/products')
        self.assertIn('max-age=30',first.headers['cache-control'])
        self.assertEqual(self.client.get('/api/products',headers={'If-None-Match':first.headers['etag']}).status_code,304)
    def test_sql_queries(self):
        self.order([{'product_id':1,'quantity':2}])
        statements=Path(__file__).with_name('queries.sql').read_text().split(';')
        with main.connect() as db:
            products=db.execute(statements[0]).fetchall()
            self.assertEqual(len(products),3)
            self.assertEqual([r for r in products if r['name']=='Toaster'][0]['availability'],'Out of stock')
            uid=self.client.get('/api/me',headers=self.auth).json()['id']
            rows=db.execute(statements[1],{'user_id':uid}).fetchall()
            self.assertEqual(rows[0]['quantity_ordered'],2)
            self.assertEqual(rows[0]['quantity_available'],18)
    def test_expired_and_tampered_tokens(self):
        import jwt
        expired=jwt.encode({'sub':'1','exp':1,'iss':'unit5-shop','aud':'shop-client'},main.SECRET,algorithm='HS256')
        self.assertEqual(self.client.get('/api/me',headers={'Authorization':'Bearer '+expired}).status_code,401)
        self.assertEqual(self.client.get('/api/me',headers={'Authorization':'Bearer malformed'}).status_code,401)

    def test_crm_routes_are_staff_only(self):
        uid=self.client.get('/api/me',headers=self.auth).json()['id']
        for path in ['/api/admin/overview','/api/admin/customers',f'/api/admin/customers/{uid}','/api/admin/orders']:
            self.assertEqual(self.client.get(path).status_code,401)
            self.assertEqual(self.client.get(path,headers=self.auth).status_code,403)
            self.assertEqual(self.client.get(path,headers=self.admin).status_code,200)
        self.assertEqual(self.client.post(f'/api/admin/customers/{uid}/notes',json={'body':'private'},headers=self.auth).status_code,403)
        self.assertNotIn('password_hash',str(self.client.get('/api/admin/customers',headers=self.admin).json()))

    def test_profile_updates_flow_into_crm(self):
        response=self.client.patch('/api/me',headers=self.auth,json={'display_name':'Alice Example','email':'alice@example.test','is_admin':True})
        self.assertEqual(response.status_code,200)
        self.assertFalse(response.json()['is_admin'])
        alice=self.client.get('/api/admin/customers',headers=self.admin).json()[1]
        self.assertEqual(alice['display_name'],'Alice Example')
        self.assertEqual(alice['email'],'alice@example.test')
        self.assertEqual(self.client.get('/api/me',headers=self.other).json()['display_name'],'')
        self.assertEqual(self.client.patch('/api/me',headers=self.auth,json={'display_name':'Alice','email':'invalid-email'}).status_code,422)
        self.assertEqual(self.client.patch('/api/me',headers=self.auth,json={'display_name':'   ','email':''}).status_code,422)

    def test_crm_metrics_do_not_duplicate_values_for_notes(self):
        oid=self.order([{'product_id':1,'quantity':2}]).json()['id']
        self.order([{'product_id':2,'quantity':1}],key='second-order')
        cancelled=self.order([{'product_id':1,'quantity':1}],key='bobs-order',auth=self.other).json()['id']
        self.client.patch(f'/api/orders/{cancelled}/status',headers=self.admin,json={'status':'cancelled'})
        uid=self.client.get('/api/me',headers=self.auth).json()['id']
        for note in ['First helpful detail','Second helpful detail']:
            self.assertEqual(self.client.post(f'/api/admin/customers/{uid}/notes',headers=self.admin,json={'body':note}).status_code,201)
        metrics=self.client.get('/api/admin/overview',headers=self.admin).json()
        self.assertEqual(metrics['customers'],2)
        self.assertEqual(metrics['total'],3)
        self.assertEqual(metrics['open_orders'],2)
        self.assertEqual(metrics['value_cents'],2750)
        customer=next(c for c in self.client.get('/api/admin/customers',headers=self.admin).json() if c['id']==uid)
        self.assertEqual(customer['spent_cents'],2750)
        self.assertEqual(customer['note_count'],2)
        self.assertEqual(customer['order_count'],2)

    def test_staff_notes_validation_and_privacy(self):
        uid=self.client.get('/api/me',headers=self.auth).json()['id']
        path=f'/api/admin/customers/{uid}/notes'
        self.assertEqual(self.client.post(path,headers=self.admin,json={'body':'   '}).status_code,422)
        self.assertEqual(self.client.post(path,headers=self.admin,json={'body':'x'*2001}).status_code,422)
        note='<script>alert(1)</script>'
        self.assertEqual(self.client.post(path,headers=self.admin,json={'body':note}).status_code,201)
        detail=self.client.get(f'/api/admin/customers/{uid}',headers=self.admin).json()
        self.assertEqual(detail['notes'][0]['body'],note)
        self.assertEqual(detail['notes'][0]['author'],'owner')
        self.assertNotIn('notes',self.client.get('/api/me',headers=self.auth).json())
        self.assertEqual(self.client.post('/api/admin/customers/999/notes',headers=self.admin,json={'body':'No customer'}).status_code,404)

    def test_customer_can_only_cancel_own_order_once(self):
        oid=self.order([{'product_id':2,'quantity':2}]).json()['id']
        path=f'/api/orders/{oid}/cancel'
        self.assertEqual(self.client.post(path,headers=self.other).status_code,404)
        self.assertEqual(self.client.post(path,headers=self.auth).status_code,200)
        self.assertEqual(self.client.post(path,headers=self.auth).status_code,409)
        with main.connect() as db:
            self.assertEqual(db.execute('SELECT stock_quantity FROM products WHERE id=2').fetchone()[0],5)
        self.assertEqual(self.client.get('/api/admin/overview',headers=self.admin).json()['value_cents'],0)

    def test_inventory_management_updates_catalog(self):
        product={'name':'Updated mug','price_cents':2900,'stock_quantity':7,'category':'Kitchen','description':'New description','art':'mug'}
        self.assertEqual(self.client.put('/api/products/2',json=product,headers=self.auth).status_code,403)
        self.assertEqual(self.client.put('/api/products/2',json=product,headers=self.admin).status_code,200)
        found=next(p for p in self.client.get('/api/products').json() if p['id']==2)
        self.assertEqual(found['description'],'New description')
        self.assertEqual(found['price_cents'],2900)
        self.assertEqual(self.order([{'product_id':2,'quantity':1}]).json()['total_cents'],2900)

    def test_idempotency_key_is_scoped_to_account(self):
        first=self.order([{'product_id':1,'quantity':1}])
        second=self.order([{'product_id':1,'quantity':1}],auth=self.other)
        self.assertEqual(first.status_code,201)
        self.assertEqual(second.status_code,201)
        self.assertNotEqual(first.json()['id'],second.json()['id'])

if __name__=='__main__':unittest.main(verbosity=2)
