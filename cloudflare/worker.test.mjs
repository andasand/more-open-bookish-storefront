import {test,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from './worker.mjs';
// This adapter exercises real SQLite constraints/triggers and emulates the documented
// D1 prepared-statement/batch interface; deployment smoke tests still run on Cloudflare.
class LocalD1 {
 constructor(){this.sqlite=new DatabaseSync(':memory:');this.sqlite.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));}
 prepare(sql){return new Statement(this,sql);}
 async batch(statements){this.sqlite.exec('BEGIN');try{const results=statements.map(s=>({results:s.execute(),success:true}));this.sqlite.exec('COMMIT');return results;}catch(e){this.sqlite.exec('ROLLBACK');throw e;}}
 close(){this.sqlite.close();}
}
class Statement{
 constructor(db,sql,args=[]){this.db=db;this.sql=sql;this.args=args;}
 bind(...args){return new Statement(this.db,this.sql,args);}
 execute(){return this.db.sqlite.prepare(this.sql).all(...this.args).map(r=>({...r}));}
 async first(){return this.execute()[0]||null;}
 async all(){return {results:this.execute(),success:true};}
 async run(){const meta=this.db.sqlite.prepare(this.sql).run(...this.args);return {success:true,meta};}
}
class Browser{
 constructor(db){this.db=db;this.cookie='';this.token=null;}
 async request(path,{method='GET',body,headers={}}={}){
  const h={...headers};if(this.cookie)h.Cookie=this.cookie;if(this.token)h.Authorization=`Bearer ${this.token}`;if(body)h['Content-Type']='application/json';
  const response=await worker.fetch(new Request('https://store.example.test'+path,{method,headers:h,body:body?JSON.stringify(body):undefined}),{DB:this.db,ASSETS:{fetch:async()=>new Response('static')}});
  const cookie=response.headers.get('Set-Cookie');if(cookie)this.cookie=cookie.split(';')[0];
  return {status:response.status,data:await response.json(),headers:response.headers};
 }
 async login(username='shopper',password='LearningStore2026!'){
  const result=await this.request('/api/token',{method:'POST',body:{username,password}});assert.equal(result.status,200);this.token=result.data.access_token;return (await this.request('/api/me')).data;
 }
 async catalog(){return (await this.request('/api/products')).data;}
 async order(product,quantity=1,key='request-0001'){
  return this.request('/api/orders',{method:'POST',headers:{'Idempotency-Key':key},body:{items:[{product_id:product.id,quantity,price_cents:1}]}});
 }
}
let db,alice,bob;
beforeEach(()=>{db=new LocalD1();alice=new Browser(db);bob=new Browser(db);});
afterEach(()=>db.close());
test('health does not allocate a workspace',async()=>{const r=await alice.request('/api/health');assert.equal(r.status,200);assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM sandboxes').get().n,0);});
test('each browser receives a private catalog and secure workspace cookie',async()=>{const a=await alice.request('/api/products'),b=await bob.request('/api/products');assert.equal(a.data.length,8);assert.equal(b.data.length,8);assert.notEqual(a.data[0].id,b.data[0].id);assert.notEqual(alice.cookie,bob.cookie);assert.match(a.headers.get('Set-Cookie'),/HttpOnly; Secure; SameSite=Strict/);assert.equal(a.headers.get('Cache-Control'),'no-store');});
test('cross-origin writes are rejected before workspace allocation',async()=>{const r=await alice.request('/api/register',{method:'POST',headers:{Origin:'https://evil.example'},body:{}});assert.equal(r.status,403);assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM sandboxes').get().n,0);});
test('shopper cannot open CRM or change catalog',async()=>{await alice.login();for(const route of ['/api/admin/overview','/api/admin/customers','/api/admin/orders'])assert.equal((await alice.request(route)).status,403);assert.equal((await alice.request('/api/products',{method:'POST',body:{}})).status,403);});
test('credentials and signed-in profile stay within one browser workspace',async()=>{const u=await alice.login();await bob.catalog();bob.token=alice.token;assert.equal((await bob.request('/api/me')).status,401);assert.equal((await alice.request('/api/me')).data.id,u.id);});
test('new account hashes passwords, cannot claim staff, and can update profile',async()=>{const c={username:'new_customer',password:'correct-horse-battery',role:'staff'};assert.equal((await alice.request('/api/register',{method:'POST',body:c})).status,201);const u=await alice.login(c.username,c.password);assert.equal(u.is_admin,false);assert.equal((await alice.request('/api/register',{method:'POST',body:c})).status,409);const saved=await alice.request('/api/me',{method:'PATCH',body:{display_name:'Example Customer',email:'test@example.test',is_admin:true}});assert.equal(saved.data.is_admin,false);assert.equal(saved.data.display_name,'Example Customer');const row=db.sqlite.prepare('SELECT password_hash FROM users WHERE id=?').get(u.id);assert.ok(row.password_hash);assert.ok(!row.password_hash.includes(c.password));});
test('order uses current server price and duplicate retry returns one order',async()=>{const p=(await alice.catalog()).find(p=>p.art==='notebook');await alice.login();const first=await alice.order(p,2);assert.equal(first.status,201);assert.equal(first.data.total_cents,3600);const retry=await alice.order(p,2);assert.equal(retry.status,200);assert.equal(retry.data.id,first.data.id);assert.equal((await alice.order(p,3)).status,409);assert.equal((await alice.catalog()).find(i=>i.id===p.id).stock_quantity,22);});
test('failed later order line rolls back earlier stock reservations and order',async()=>{const catalog=await alice.catalog(),good=catalog.find(p=>p.art==='notebook'),empty=catalog.find(p=>p.art==='toaster');await alice.login();const result=await alice.request('/api/orders',{method:'POST',headers:{'Idempotency-Key':'failed-order'},body:{items:[{product_id:good.id,quantity:2},{product_id:empty.id,quantity:1}]}});assert.equal(result.status,409);assert.equal((await alice.catalog()).find(p=>p.id===good.id).stock_quantity,24);assert.equal((await alice.request('/api/orders')).data.length,0);});
test('concurrent buyers cannot oversell the last item',async()=>{const p=(await alice.catalog()).find(p=>p.art==='mug');await alice.login('store_manager');await alice.request(`/api/products/${p.id}`,{method:'PUT',body:{...p,stock_quantity:1}});await alice.login();const results=await Promise.all([alice.order(p,1,'parallel-1'),alice.order(p,1,'parallel-2')]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);});
test('invalid quantities and foreign products are rejected',async()=>{const p=(await alice.catalog())[0],other=(await bob.catalog())[0];await alice.login();assert.equal((await alice.order(p,0)).status,422);assert.equal((await alice.order(p,1.5)).status,422);assert.equal((await alice.order(other,1)).status,404);});
test('staff from another workspace cannot read or change customer data',async()=>{const u=await alice.login(),p=(await alice.catalog())[0],order=await alice.order(p);await bob.login('store_manager');assert.equal((await bob.request(`/api/admin/customers/${u.id}`)).status,404);assert.equal((await bob.request(`/api/admin/customers/${u.id}/notes`,{method:'POST',body:{body:'private'}})).status,404);assert.equal((await bob.request(`/api/orders/${order.data.id}/status`,{method:'PATCH',body:{status:'cancelled'}})).status,404);assert.equal((await bob.request('/api/admin/overview')).data.total,0);});
test('CRM totals exclude cancellations and notes do not multiply totals',async()=>{const u=await alice.login(),p=(await alice.catalog()).find(p=>p.art==='notebook');const first=await alice.order(p,2);await alice.order(p,1,'cancel-me');await alice.login('store_manager');const orders=(await alice.request('/api/admin/orders')).data;const cancel=orders.find(o=>o.id!==first.data.id);await alice.request(`/api/orders/${cancel.id}/status`,{method:'PATCH',body:{status:'cancelled'}});for(const body of ['One note','Second note'])assert.equal((await alice.request(`/api/admin/customers/${u.id}/notes`,{method:'POST',body:{body}})).status,201);const overview=(await alice.request('/api/admin/overview')).data;assert.equal(overview.value_cents,3600);assert.equal(overview.total,2);const customer=(await alice.request('/api/admin/customers')).data.find(c=>c.id===u.id);assert.equal(customer.spent_cents,3600);assert.equal(customer.note_count,2);});
test('cancellation restores inventory exactly once and enforces ownership',async()=>{const p=(await alice.catalog()).find(p=>p.art==='mug');await alice.login();const order=await alice.order(p,2);assert.equal((await alice.request(`/api/orders/${order.data.id}/cancel`,{method:'POST'})).status,200);assert.equal((await alice.request(`/api/orders/${order.data.id}/cancel`,{method:'POST'})).status,409);assert.equal((await alice.catalog()).find(i=>i.id===p.id).stock_quantity,18);});
test('staff lifecycle transitions prevent skipping directly to completed',async()=>{await alice.login();const p=(await alice.catalog())[0],order=await alice.order(p);await alice.login('store_manager');const path=`/api/orders/${order.data.id}/status`;assert.equal((await alice.request(path,{method:'PATCH',body:{status:'completed'}})).status,409);for(const status of ['processing','shipped','completed'])assert.equal((await alice.request(path,{method:'PATCH',body:{status}})).status,200);assert.equal((await alice.request(path,{method:'PATCH',body:{status:'cancelled'}})).status,409);});
