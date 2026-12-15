// Pages hosted adapter. The coursework FastAPI implementation remains in main.py.
import { CATALOG } from './catalog.mjs';
const COOKIE='__Host-openbook_sandbox';
const DEMO_PASSWORD='LearningStore2026!';
const SAFE_ART=new Set(['notebook','mug','lamp','tote','bottle','tray','pen','toaster']);
const enc=new TextEncoder();
class HttpError extends Error {constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new HttpError(status,message);};
const now=()=>Math.floor(Date.now()/1000);
const bytes=()=>crypto.getRandomValues(new Uint8Array(32));
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const random=()=>b64(bytes()).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
function json(data,status=200,headers={}) {return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});}
async function body(request){
 if(Number(request.headers.get('Content-Length')||0)>20000)fail(413,'Request too large');
 const text=await request.text();if(text.length>20000)fail(413,'Request too large');
 try{const value=JSON.parse(text);if(!value||typeof value!=='object'||Array.isArray(value))fail(422,'Expected an object');return value;}catch(e){if(e instanceof HttpError)throw e;fail(422,'Invalid JSON');}
}
function integer(value,min=0,max=100000000){if(!Number.isSafeInteger(value)||value<min||value>max)fail(422,'Invalid number');return value;}
function text(value,min,max){if(typeof value!=='string'||value.trim().length<min||value.length>max)fail(422,'Invalid text');return value.trim();}
function credentials(value){const username=text(value.username,3,40);if(!/^[A-Za-z0-9_]+$/.test(username))fail(422,'Use letters, numbers or underscores for your username');if(typeof value.password!=='string'||value.password.length<12||value.password.length>128)fail(422,'Password must be 12–128 characters');return {username,password:value.password};}
function product(value){
 const item={name:text(value.name,1,100),price_cents:integer(value.price_cents),stock_quantity:integer(value.stock_quantity),category:text(value.category||'Everyday',1,40),description:typeof value.description==='string'?value.description:'',art:value.art||'notebook'};
 if(item.description.length>1000||!SAFE_ART.has(item.art))fail(422,'Invalid product description or illustration');return item;
}
async function passwordHash(password,salt=bytes()){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:100000,hash:'SHA-256'},key,256);
 return `${b64(salt)}:${b64(bits)}`;
}
async function verifyPassword(password,stored){
 if(!stored)return false;
 const [salt,expected]=stored.split(':');const actual=(await passwordHash(password,unb64(salt))).split(':')[1];
 let diff=actual.length^expected.length;for(let i=0;i<actual.length;i++)diff|=actual.charCodeAt(i)^(expected.charCodeAt(i)||0);return diff===0;
}
function publicUser(user){return {id:user.id,username:user.username,display_name:user.display_name,email:user.email,is_admin:user.role==='staff'};}
async function sandbox(request,db){
 const cookie=request.headers.get('Cookie')||'';
 const found=cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='));
 const candidate=found?.slice(COOKIE.length+1);
 if(candidate&&/^[A-Za-z0-9_-]{43}$/.test(candidate)){
  const row=await db.prepare('SELECT id FROM sandboxes WHERE id=? AND expires_at>?').bind(candidate,now()).first();
  if(row)return {id:row.id,cookie:null};
 }
 const id=random();
 const stmts=[db.prepare('INSERT INTO sandboxes(id,expires_at) VALUES(?,?)').bind(id,now()+7*86400)];
 for(const [name,price,stock,category,description,art]of CATALOG)stmts.push(db.prepare('INSERT INTO products(sandbox_id,name,price_cents,stock_quantity,category,description,art) VALUES(?,?,?,?,?,?,?)').bind(id,name,price,stock,category,description,art));
 for(const [username,name,email,role]of [['shopper','Alex Morgan','alex@example.test','customer'],['store_manager','Store Manager','manager@example.test','staff']])stmts.push(db.prepare('INSERT INTO users(sandbox_id,username,display_name,email,role,demo) VALUES(?,?,?,?,?,1)').bind(id,username,name,email,role));
 // Expired demo data is disposable; bounded cleanup avoids unbounded work.
 stmts.push(db.prepare('DELETE FROM sandboxes WHERE id IN (SELECT id FROM sandboxes WHERE expires_at<? LIMIT 5)').bind(now()));
 await db.batch(stmts);
 return {id,cookie:`${COOKIE}=${id}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${7*86400}`};
}
async function auth(request,db,tenant,staff=false){
 const match=(request.headers.get('Authorization')||'').match(/^Bearer ([A-Za-z0-9_-]{43})$/);
 if(!match)fail(401,'Sign in required');
 const user=await db.prepare('SELECT u.* FROM tokens t JOIN users u ON u.id=t.user_id WHERE t.token_hash=? AND t.expires_at>? AND u.sandbox_id=?').bind(await sha(match[1]),now(),tenant).first();
 if(!user)fail(401,'Invalid or expired token');if(staff&&user.role!=='staff')fail(403,'Staff access required');return user;
}
async function placeOrder(request,db,tenant,user){
 const input=await body(request),key=request.headers.get('Idempotency-Key');
 if(!key||key.length<8||key.length>80)fail(422,'An idempotency key is required');
 if(!Array.isArray(input.items)||input.items.length<1||input.items.length>20)fail(422,'Orders need 1–20 product lines');
 const counts=new Map();for(const item of input.items){const id=integer(item.product_id,1),q=integer(item.quantity,1,100);counts.set(id,(counts.get(id)||0)+q);}
 for(const q of counts.values())if(q>100)fail(422,'Maximum quantity is 100 per product');
 const items=[...counts].sort((a,b)=>a[0]-b[0]),fingerprint=await sha(JSON.stringify(items));
 const lookup=()=>db.prepare('SELECT * FROM orders WHERE user_id=? AND request_key=? AND sandbox_id=?').bind(user.id,key,tenant).first();
 const existing=await lookup();if(existing){if(existing.request_hash!==fingerprint)fail(409,'Key already used for different items');return json(existing,200);}
 const placeholders=items.map(()=>'?').join(',');
 const products=await db.prepare(`SELECT id FROM products WHERE sandbox_id=? AND id IN (${placeholders})`).bind(tenant,...items.map(([id])=>id)).all();
 if(products.results.length!==items.length)fail(404,'Product not found');
 const stmts=[db.prepare('INSERT INTO orders(sandbox_id,user_id,request_key,request_hash) VALUES(?,?,?,?)').bind(tenant,user.id,key,fingerprint)];
 for(const [pid,qty]of items)stmts.push(db.prepare('INSERT INTO order_items(order_id,product_id,quantity,unit_price_cents) SELECT (SELECT id FROM orders WHERE user_id=? AND request_key=? AND sandbox_id=?),id,?,price_cents FROM products WHERE id=? AND sandbox_id=?').bind(user.id,key,tenant,qty,pid,tenant));
 stmts.push(db.prepare('UPDATE orders SET total_cents=(SELECT SUM(quantity*unit_price_cents) FROM order_items WHERE order_id=orders.id) WHERE user_id=? AND request_key=? AND sandbox_id=?').bind(user.id,key,tenant));
 stmts.push(db.prepare('SELECT * FROM orders WHERE user_id=? AND request_key=? AND sandbox_id=?').bind(user.id,key,tenant));
 try{const result=await db.batch(stmts);return json(result.at(-1).results[0],201);}catch(e){
  const prior=await lookup();if(prior){if(prior.request_hash!==fingerprint)fail(409,'Key already used for different items');return json(prior,200);}
  if(String(e).includes('INSUFFICIENT_STOCK'))fail(409,'Insufficient stock');throw e;
 }
}
async function dispatch(request,env,tenant){
 const db=env.DB,url=new URL(request.url),path=url.pathname,method=request.method;
 if(path==='/api/products'&&method==='GET'){
  // A catalog is tenant-specific because demo inventory changes are isolated by visitor.
  return json((await db.prepare('SELECT id,name,price_cents,stock_quantity,category,description,art FROM products WHERE sandbox_id=? ORDER BY name').bind(tenant).all()).results);
 }
 if(path==='/api/register'&&method==='POST'){
  const {username,password}=credentials(await body(request));
  if(['shopper','store_manager'].includes(username))fail(409,'That demo username is reserved');
  const count=await db.prepare('SELECT COUNT(*) AS n FROM users WHERE sandbox_id=?').bind(tenant).first();if(count.n>=20)fail(429,'This demo workspace has reached its account limit');
  try{const result=await db.prepare('INSERT INTO users(sandbox_id,username,password_hash) VALUES(?,?,?) RETURNING id,username').bind(tenant,username,await passwordHash(password)).first();return json(result,201);}catch(e){if(String(e).includes('UNIQUE'))fail(409,'Username unavailable');throw e;}
 }
 if(path==='/api/token'&&method==='POST'){
  const {username,password}=credentials(await body(request));
  const user=await db.prepare('SELECT * FROM users WHERE sandbox_id=? AND username=?').bind(tenant,username).first();
  const valid=user?.demo?password===DEMO_PASSWORD:await verifyPassword(password,user?.password_hash);
  if(!user||!valid)fail(401,'Incorrect username or password');
  const value=random();await db.batch([db.prepare('DELETE FROM tokens WHERE user_id=? AND expires_at<?').bind(user.id,now()),db.prepare('INSERT INTO tokens(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(await sha(value),user.id,now()+900)]);
  return json({access_token:value,token_type:'bearer'});
 }
 const user=await auth(request,db,tenant,path.startsWith('/api/admin/')||(['POST','PUT'].includes(method)&&path.startsWith('/api/products'))||path.endsWith('/status'));
 if(path==='/api/me'&&method==='GET')return json(publicUser(user));
 if(path==='/api/me'&&method==='PATCH'){
  const input=await body(request),name=text(input.display_name,1,80),email=text(input.email||'',0,254);
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(422,'Enter a valid email address');
  await db.prepare('UPDATE users SET display_name=?,email=? WHERE id=? AND sandbox_id=?').bind(name,email,user.id,tenant).run();return json(publicUser({...user,display_name:name,email}));
 }
 if(path==='/api/products'&&method==='POST'){
  const p=product(await body(request));
  const total=await db.prepare('SELECT COUNT(*) AS n FROM products WHERE sandbox_id=?').bind(tenant).first();if(total.n>=40)fail(429,'Demo catalog limit reached');
  return json(await db.prepare('INSERT INTO products(sandbox_id,name,price_cents,stock_quantity,category,description,art) VALUES(?,?,?,?,?,?,?) RETURNING *').bind(tenant,p.name,p.price_cents,p.stock_quantity,p.category,p.description,p.art).first(),201);
 }
 const productMatch=path.match(/^\/api\/products\/(\d+)$/);
 if(productMatch&&method==='PUT'){
  const p=product(await body(request));const row=await db.prepare('UPDATE products SET name=?,price_cents=?,stock_quantity=?,category=?,description=?,art=? WHERE id=? AND sandbox_id=? RETURNING *').bind(p.name,p.price_cents,p.stock_quantity,p.category,p.description,p.art,Number(productMatch[1]),tenant).first();if(!row)fail(404,'Product not found');return json(row);
 }
 if(path==='/api/orders'&&method==='POST')return placeOrder(request,db,tenant,user);
 if(path==='/api/orders'&&method==='GET')return json((await db.prepare('SELECT o.id AS order_id,o.created_at,o.status,p.name,oi.quantity AS quantity_ordered,p.stock_quantity AS quantity_available,oi.unit_price_cents,o.total_cents FROM orders o JOIN order_items oi ON oi.order_id=o.id JOIN products p ON p.id=oi.product_id WHERE o.user_id=? AND o.sandbox_id=? ORDER BY o.id DESC,p.name').bind(user.id,tenant).all()).results);
 const cancel=path.match(/^\/api\/orders\/(\d+)\/cancel$/),status=path.match(/^\/api\/orders\/(\d+)\/status$/);
 if((cancel&&method==='POST')||(status&&method==='PATCH')){
  const id=Number((cancel||status)[1]);const prior=await db.prepare('SELECT * FROM orders WHERE id=? AND sandbox_id=?').bind(id,tenant).first();
  if(!prior||(cancel&&prior.user_id!==user.id))fail(404,'Order not found');
  const value=cancel?'cancelled':(await body(request)).status;
  if(!['processing','shipped','completed','cancelled'].includes(value))fail(422,'Invalid status');
  try{const result=await db.prepare('UPDATE orders SET status=? WHERE id=? AND sandbox_id=? AND status=? RETURNING id,status').bind(value,id,tenant,prior.status).first();if(!result)fail(409,'Order changed; refresh and try again');return json(result);}catch(e){if(String(e).includes('INVALID_STATUS_TRANSITION'))fail(409,'Invalid status transition');throw e;}
 }
 if(path==='/api/admin/overview'&&method==='GET'){
  const [customers,orders]=await db.batch([db.prepare("SELECT COUNT(*) AS n FROM users WHERE sandbox_id=? AND role!='staff'").bind(tenant),db.prepare("SELECT COUNT(*) AS total,COALESCE(SUM(CASE WHEN status!='cancelled' THEN total_cents ELSE 0 END),0) AS value_cents,COALESCE(SUM(CASE WHEN status IN ('placed','processing') THEN 1 ELSE 0 END),0) AS open_orders FROM orders WHERE sandbox_id=?").bind(tenant)]);
  return json({customers:customers.results[0].n,...orders.results[0]});
 }
 if(path==='/api/admin/customers'&&method==='GET')return json((await db.prepare("SELECT u.id,u.username,u.display_name,u.email,COALESCE(t.order_count,0) AS order_count,COALESCE(t.spent_cents,0) AS spent_cents,t.last_order,(SELECT COUNT(*) FROM customer_notes n WHERE n.customer_id=u.id AND n.sandbox_id=u.sandbox_id) AS note_count FROM users u LEFT JOIN (SELECT user_id,COUNT(*) AS order_count,MAX(created_at) AS last_order,SUM(CASE WHEN status!='cancelled' THEN total_cents ELSE 0 END) AS spent_cents FROM orders WHERE sandbox_id=? GROUP BY user_id) t ON t.user_id=u.id WHERE u.sandbox_id=? AND u.role!='staff' ORDER BY u.id DESC").bind(tenant,tenant).all()).results);
 if(path==='/api/admin/orders'&&method==='GET')return json((await db.prepare('SELECT o.id,o.created_at,o.status,o.total_cents,u.username,u.display_name FROM orders o JOIN users u ON u.id=o.user_id WHERE o.sandbox_id=? ORDER BY o.id DESC').bind(tenant).all()).results);
 const customer=path.match(/^\/api\/admin\/customers\/(\d+)(\/notes)?$/);
 if(customer){
  const id=Number(customer[1]);const row=await db.prepare("SELECT id,username,display_name,email FROM users WHERE id=? AND sandbox_id=? AND role!='staff'").bind(id,tenant).first();if(!row)fail(404,'Customer not found');
  if(!customer[2]&&method==='GET'){
   const [notes,orders]=await db.batch([db.prepare('SELECT n.id,n.body,n.created_at,u.username AS author FROM customer_notes n JOIN users u ON u.id=n.author_id WHERE n.customer_id=? AND n.sandbox_id=? ORDER BY n.id DESC').bind(id,tenant),db.prepare('SELECT id,created_at,status,total_cents FROM orders WHERE user_id=? AND sandbox_id=? ORDER BY id DESC').bind(id,tenant)]);return json({...row,notes:notes.results,orders:orders.results});
  }
  if(customer[2]&&method==='POST'){
   const value=text((await body(request)).body,1,2000);return json(await db.prepare('INSERT INTO customer_notes(sandbox_id,customer_id,author_id,body) VALUES(?,?,?,?) RETURNING id,body').bind(tenant,id,user.id,value).first(),201);
  }
 }
 fail(404,'API route not found');
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  if(url.pathname==='/api/health')return json({ok:Boolean(env.DB),platform:'cloudflare-pages',mode:'isolated-demo'});
  if(!env.DB)return json({detail:'The demo database binding is not configured yet.'},503);
  let workspace;
  try{
   const origin=request.headers.get('Origin');if(origin&&origin!==url.origin)fail(403,'Cross-origin requests are not accepted');
   workspace=await sandbox(request,env.DB);
   let response=await dispatch(request,env,workspace.id);
   if(workspace.cookie){response=new Response(response.body,response);response.headers.set('Set-Cookie',workspace.cookie);}
   return response;
  }catch(e){
   const result=json({detail:e instanceof HttpError?e.message:'The demo service could not complete that request.'},e instanceof HttpError?e.status:500);
   if(workspace?.cookie)result.headers.set('Set-Cookie',workspace.cookie);
   if(!(e instanceof HttpError))console.error('Store API failure',String(e));return result;
  }
 }
};
export { passwordHash, verifyPassword };
