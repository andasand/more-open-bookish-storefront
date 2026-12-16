'use strict';
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const money=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const date=value=>value?new Date(value.includes('T')?value:value.replace(' ','T')+'Z').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'—';
let token=null,user=null,catalog=[],category='All',authMode='login',route='shop',deskTab='customers',crm={customers:[],orders:[]},afterLogin=null,checkoutBusy=false,toastTimer;
let cart=new Map(),pendingKey=null,pendingOwner=null,initialCatalog;
try{const saved=JSON.parse(sessionStorage.getItem('openbook-bag')||'{}');cart=new Map((saved.items||[]).filter(([id,q])=>Number.isInteger(id)&&id>0&&Number.isInteger(q)&&q>0&&q<=100));pendingKey=saved.key||null;pendingOwner=saved.owner||null;}catch{}
function persistCart(){sessionStorage.setItem('openbook-bag',JSON.stringify({items:[...cart],key:pendingKey,owner:pendingOwner}));}
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),5000);}
function image(p){const kind=['notebook','mug','lamp','tote','bottle','tray','pen','toaster'].includes(p.art)?p.art:'notebook';return `/static/art/${kind}.svg`;}
function openDialog(id){const dialog=$(id);if(!dialog.open)dialog.showModal();}
function clearPrivateViews(){
 $('order-list').replaceChildren();$('customer-detail').replaceChildren();$('desk-content').replaceChildren();$('crm-stats').replaceChildren();crm={customers:[],orders:[]};
}
function closeDialogs(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());}
async function api(path,options={}){
 if(initialCatalog)await initialCatalog;
 const headers={...(options.body?{'Content-Type':'application/json'}:{}),...options.headers};
 if(token)headers.Authorization=`Bearer ${token}`;
 const response=await fetch(path,{...options,headers,cache:'no-store'});
 let body;try{body=await response.json();}catch{throw new Error('The server returned an unexpected response. Please try again.');}
 if(!response.ok){
  if(response.status===401&&token){token=null;user=null;clearPrivateViews();$('crm-view').hidden=true;$('orders-view').hidden=true;$('shop-view').hidden=false;updateHeader();}
  const message=typeof body.detail==='string'?body.detail:body.detail?.map(e=>e.msg).join('; ')||'Please check your input and try again.';
  throw new Error(message);
 }
 return body;
}
function buttonDisabled(button,busy,text){button.disabled=busy;if(text)button.textContent=text;}
async function loadCatalog(){
 const response=await fetch('/api/products',{cache:'no-cache'});
 if(!response.ok)throw new Error('The collection could not be loaded. Please refresh.');
 const data=await response.json();
 if(!Array.isArray(data)||data.some(p=>!Number.isInteger(p.id)||typeof p.name!=='string'||!Number.isInteger(p.price_cents)||p.price_cents<0||!Number.isInteger(p.stock_quantity)||p.stock_quantity<0))throw new Error('The collection data is incomplete.');
 catalog=data;
 for(const [id]of cart){if(!catalog.some(p=>p.id===id)){cart.delete(id);pendingKey=null;}}
 persistCart();renderCatalog();renderCart();
}
function renderCatalog(){
 const search=$('product-search').value.trim().toLowerCase();
 let products=catalog.filter(p=>(category==='All'||p.category===category)&&`${p.name} ${p.description} ${p.category}`.toLowerCase().includes(search));
 const sort=$('product-sort').value;
 products.sort((a,b)=>sort==='low'?a.price_cents-b.price_cents:sort==='high'?b.price_cents-a.price_cents:sort==='name'?a.name.localeCompare(b.name):a.id-b.id);
 $('catalog-count').textContent=`${products.length} ${products.length===1?'good thing':'good things'}${category==='All'?'':` for ${category.toLowerCase()}`}`;
 $('products').innerHTML=products.length?products.map(p=>`<article class="product-card"><button class="product-image" data-product="${p.id}" aria-label="View ${esc(p.name)}"><img src="${image(p)}" alt="${esc(p.name)}" loading="lazy">${p.stock_quantity===0?'<span class="badge out">BACK SOON</span>':p.stock_quantity<10?'<span class="badge">JUST A FEW LEFT</span>':''}</button><div class="product-meta"><button class="product-name" data-product="${p.id}">${esc(p.name)}</button><span class="product-price">${money(p.price_cents)}</span></div><p class="product-category">${esc(p.category||'Everyday')}</p><button class="add-button" data-add="${p.id}" ${p.stock_quantity===0?'disabled':''}>${p.stock_quantity===0?'Out of stock':'Add to bag'}</button></article>`).join(''):`<div class="empty-state"><h2>Nothing here just yet.</h2><p>Try another search or choose a different category.</p><button class="secondary-button" data-reset-search>Show all goods</button></div>`;
}
function addToCart(id){
 if(checkoutBusy)return;
 const p=catalog.find(p=>p.id===id);if(!p)return;
 const count=cart.get(id)||0;
 if(count>=p.stock_quantity)return toast('That is all the stock available for this item.');
 cart.set(id,count+1);pendingKey=null;persistCart();renderCart();toast(`${p.name} added to your bag.`);
}
function adjustQuantity(id,delta){
 if(checkoutBusy)return;
 const p=catalog.find(p=>p.id===id);const next=(cart.get(id)||0)+delta;
 if(next>p.stock_quantity&&delta>0)return toast('No more of this item is available.');
 if(next<=0)cart.delete(id);else cart.set(id,next);
 pendingKey=null;persistCart();renderCart();
}
function renderCart(){
 const count=[...cart.values()].reduce((a,b)=>a+b,0);$('cart-count').textContent=count;$('bag-number').textContent=`(${count})`;$('cart-button').setAttribute('aria-label',`Open shopping bag, ${count} items`);
 let total=0;
 $('cart-items').innerHTML=cart.size?[...cart].map(([id,qty])=>{
  const p=catalog.find(p=>p.id===id);if(!p)return '';total+=p.price_cents*qty;
  return `<article class="cart-item"><img src="${image(p)}" alt=""><div><h3>${esc(p.name)}</h3><p>${money(p.price_cents)} each${qty>p.stock_quantity?' · stock changed':''}</p><div class="quantity-row"><div class="quantity-stepper"><button data-quantity="${id}" data-delta="-1" aria-label="Remove one ${esc(p.name)}" ${checkoutBusy?'disabled':''}>−</button><span>${qty}</span><button data-quantity="${id}" data-delta="1" aria-label="Add one ${esc(p.name)}" ${checkoutBusy?'disabled':''}>+</button></div><span>${money(p.price_cents*qty)}</span></div><button class="remove-item" data-remove="${id}" ${checkoutBusy?'disabled':''}>Remove</button></div></article>`;
 }).join(''):`<div class="empty-state"><h2>A little room for something good.</h2><p>Your bag is empty.</p><button class="secondary-button" data-continue>Keep exploring</button></div>`;
 $('cart-summary').innerHTML=cart.size?`<div class="summary-row"><span>Estimated total</span><strong>${money(total)}</strong></div><button class="primary-button full" id="checkout" ${checkoutBusy?'disabled':''}>${checkoutBusy?'Placing your order…':user?'Place test order':'Sign in to check out'}</button><p class="cart-disclaimer">This is a learning store. No payment or shipping details are collected, and no goods are shipped. Final prices and stock are confirmed by the server.</p>`:'';
}
function showProduct(id){
 const p=catalog.find(p=>p.id===id);if(!p)return;
 $('product-detail').innerHTML=`<div class="detail-grid"><img src="${image(p)}" alt="${esc(p.name)}"><div class="detail-copy"><p class="eyebrow">${esc(p.category)}</p><h2>${esc(p.name)}</h2><p class="detail-price">${money(p.price_cents)}</p><p class="muted">${esc(p.description)}</p><p class="muted">${p.stock_quantity?`${p.stock_quantity} available`:'Back soon · currently out of stock'}</p><button class="primary-button full" data-add="${p.id}" ${p.stock_quantity?'':'disabled'}>${p.stock_quantity?'Add to bag':'Out of stock'}</button></div></div>`;
 openDialog('product-dialog');
}
function updateHeader(){
 $('account-button').textContent=user?(user.display_name||user.username).split(' ')[0]:'Sign in';
 document.querySelector('[data-route="crm"]').classList.toggle('staff-active',Boolean(user?.is_admin));
 renderCart();
}
function configureAuth(mode){authMode=mode;$('auth-submit').textContent=mode==='login'?'Sign in':'Create account';$('password').autocomplete=mode==='login'?'current-password':'new-password';document.querySelectorAll('[data-auth]').forEach(b=>b.classList.toggle('selected',b.dataset.auth===mode));$('auth-error').textContent='';}
function requireLogin(callback,staff=false){
 if(user&&(!staff||user.is_admin)){callback();return;}
 if(user&&staff&&!user.is_admin){toast('The customer desk is for store staff. Sign in with the manager demo account to explore.');}
 afterLogin=callback;configureAuth('login');$('auth-intro').textContent=staff?'Sign in as store staff to open the customer desk.':'Sign in to keep your orders together.';openDialog('auth-dialog');
}
async function authenticate(username,password,register=false){
 if(register)await api('/api/register',{method:'POST',body:JSON.stringify({username,password})});
 const result=await api('/api/token',{method:'POST',body:JSON.stringify({username,password})});
 token=result.access_token;user=await api('/api/me');clearPrivateViews();
 if(pendingOwner!==user.id){pendingKey=null;pendingOwner=user.id;persistCart();}
 $('password').value='';$('auth-dialog').close();updateHeader();toast(register?'Your account is ready. Welcome to Open Book.':`Welcome back, ${user.display_name||user.username}.`);
 const next=afterLogin;afterLogin=null;
 if(next)await next();else if(route!=='shop')await showRoute(route);
}
async function checkout(){
 if(checkoutBusy)return;
 if(!user){$('cart-dialog').close();requireLogin(()=>{$('cart-dialog').showModal();});return;}
 if(!cart.size)return;
 checkoutBusy=true;pendingKey ||= crypto.randomUUID();pendingOwner=user.id;persistCart();renderCart();
 try{
  const order=await api('/api/orders',{method:'POST',headers:{'Idempotency-Key':pendingKey},body:JSON.stringify({items:[...cart].map(([product_id,quantity])=>({product_id,quantity}))})});
  cart.clear();pendingKey=null;persistCart();$('cart-dialog').close();
  await loadCatalog();location.hash='orders';await showRoute('orders');toast(`Order #${String(order.id).padStart(4,'0')} placed. Test order only — no charge.`);
 }catch(error){toast(error.message);try{await loadCatalog();}catch{}}
 finally{checkoutBusy=false;renderCart();}
}
function statusBadge(status){return `<span class="status ${esc(status)}">${esc(status)}</span>`;}
async function renderOrders(){
 $('order-list').innerHTML='<p class="muted">Loading your orders…</p>';
 try{
  const identity=user?.id;const lines=await api('/api/orders');if(user?.id!==identity)return;const grouped=new Map();
  for(const line of lines){if(!grouped.has(line.order_id))grouped.set(line.order_id,{...line,items:[]});grouped.get(line.order_id).items.push(line);}
  $('order-list').innerHTML=grouped.size?[...grouped.values()].map(order=>`<article class="order-card"><div class="order-top"><div><h3>Order #${String(order.order_id).padStart(4,'0')}</h3><small>${date(order.created_at)}</small></div>${statusBadge(order.status)}</div>${order.items.map(i=>`<div class="order-line"><span>${esc(i.name)} × ${i.quantity_ordered}</span><span>${money(i.unit_price_cents*i.quantity_ordered)}</span></div>`).join('')}<div class="order-bottom"><strong>${money(order.total_cents)}</strong>${['placed','processing'].includes(order.status)?`<button class="inline-action" data-cancel="${order.order_id}">Cancel test order</button>`:''}</div></article>`).join(''):`<div class="empty-state"><h2>Your first good find is waiting.</h2><p>You haven’t placed an order yet.</p><a class="primary-button" href="#shop">Explore the collection</a></div>`;
 }catch(error){$('order-list').innerHTML=`<div class="empty-state"><p>${esc(error.message)}</p><button class="primary-button" data-login-orders>Sign in</button></div>`;}
}
async function showRoute(next){
 const anchor=['newsstand','reading','tables'].includes(next)?next:null;
 if(anchor)next='cafe';
 if(!['cafe','shop','orders','crm'].includes(next))next='cafe';
 route=next;
 if(['orders','crm'].includes(next)&&(!user||(next==='crm'&&!user.is_admin))){requireLogin(()=>showRoute(next),next==='crm');return;}
 for(const view of ['cafe','shop','orders','crm'])$(`${view}-view`).hidden=view!==next;
 document.querySelectorAll('[data-route]').forEach(a=>a.classList.toggle('active',a.dataset.route===next));
 if(anchor)requestAnimationFrame(()=>document.getElementById(anchor)?.scrollIntoView({block:'start'}));
 if(next==='orders')await renderOrders();
 if(next==='crm')await refreshCRM();
}
async function refreshCRM(){
 $('desk-content').innerHTML='<p class="muted">Loading the customer desk…</p>';
 try{
  const identity=user?.id;const [overview,customers,orders]=await Promise.all([api('/api/admin/overview'),api('/api/admin/customers'),api('/api/admin/orders')]);
  if(user?.id!==identity||!user?.is_admin)return;crm={customers,orders};
  $('crm-stats').innerHTML=[['Customers',overview.customers,'Customer accounts, excluding staff'],['Orders',overview.total,'Includes cancelled orders'],['Open orders',overview.open_orders,'Placed and processing'],['Order value',money(overview.value_cents),'Excludes cancelled · no payments collected']].map(([label,value,detail])=>`<div class="stat"><p>${label}</p><strong>${value}</strong><small>${detail}</small></div>`).join('');
  renderDesk();
 }catch(error){$('desk-content').innerHTML=`<div class="empty-state"><p>${esc(error.message)}</p></div>`;toast(error.message);}
}
function renderDesk(){
 if(!user?.is_admin){$('desk-content').replaceChildren();return;}
 const search=$('desk-search').value.toLowerCase().trim();let html='';
 if(deskTab==='customers'){
  const list=crm.customers.filter(c=>`${c.username} ${c.display_name} ${c.email}`.toLowerCase().includes(search));
  html=`<table><thead><tr><th>CUSTOMER</th><th>ORDERS</th><th>ORDER VALUE</th><th>LAST ORDER</th><th>NOTES</th></tr></thead><tbody>${list.map(c=>`<tr><td><div class="customer-name-cell"><span class="avatar">${esc((c.display_name||c.username).slice(0,2).toUpperCase())}</span><div><button class="customer-link" data-customer="${c.id}">${esc(c.display_name||c.username)}</button><small>${esc(c.email||'@'+c.username)}</small></div></div></td><td>${c.order_count}</td><td>${money(c.spent_cents)}</td><td>${date(c.last_order)}</td><td>${c.note_count}</td></tr>`).join('')}</tbody></table>`;
  if(!list.length)html=emptyDesk('No customers match your search.');
 }else if(deskTab==='orders'){
  const list=crm.orders.filter(o=>`${o.id} ${o.username} ${o.display_name} ${o.status}`.toLowerCase().includes(search));
  const transitions={placed:['processing','cancelled'],processing:['shipped','cancelled'],shipped:['completed'],completed:[],cancelled:[]};
  html=`<table><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>TOTAL</th><th>STATUS</th><th>NEXT STEP</th></tr></thead><tbody>${list.map(o=>`<tr><td>#${String(o.id).padStart(4,'0')}</td><td>${esc(o.display_name||o.username)}</td><td>${date(o.created_at)}</td><td>${money(o.total_cents)}</td><td>${statusBadge(o.status)}</td><td>${transitions[o.status]?.length?`<select data-order-status="${o.id}" aria-label="Update order ${o.id} status"><option value="">Update status</option>${transitions[o.status].map(s=>`<option value="${s}">${s}</option>`).join('')}</select>`:'—'}</td></tr>`).join('')}</tbody></table>`;
  if(!list.length)html=emptyDesk('No orders match your search.');
 }else{
  const list=catalog.filter(p=>`${p.name} ${p.category}`.toLowerCase().includes(search));
  html=`<div class="inventory-heading"><p class="muted small">Product changes appear in the shop after refresh.</p><button class="secondary-button" data-new-product>Add product</button></div><table><thead><tr><th>PRODUCT</th><th>CATEGORY</th><th>PRICE</th><th>STOCK</th><th>MANAGE</th></tr></thead><tbody>${list.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.category)}</td><td>${money(p.price_cents)}</td><td>${p.stock_quantity}</td><td><button class="inline-action" data-edit-product="${p.id}">Edit</button></td></tr>`).join('')}</tbody></table>`;
 }
 $('desk-content').innerHTML=`<div class="table-wrap">${html}</div>`;
}
function emptyDesk(message){return `<div class="empty-state"><p>${esc(message)}</p></div>`;}
async function openCustomer(id){
 try{
  const customer=await api(`/api/admin/customers/${id}`);if(!user?.is_admin)return;
  $('customer-detail').innerHTML=`<p class="eyebrow">CUSTOMER RECORD</p><h2>${esc(customer.display_name||customer.username)}</h2><p class="muted">${esc(customer.email||'@'+customer.username)}</p><h3 class="mini-heading">ORDER HISTORY</h3>${customer.orders.length?customer.orders.map(o=>`<div class="order-line"><span>#${String(o.id).padStart(4,'0')} · ${date(o.created_at)}</span><span>${money(o.total_cents)} ${statusBadge(o.status)}</span></div>`).join(''):'<p class="muted small">No orders yet.</p>'}<h3 class="mini-heading">STAFF NOTES</h3><p class="muted small">Visible to staff only. Use synthetic information in this learning store.</p><form id="note-form" data-customer-id="${customer.id}"><label><span class="sr-only">New staff note</span><textarea name="body" rows="3" maxlength="2000" required placeholder="Add a helpful detail for the next conversation…"></textarea></label><button class="primary-button">Save note</button></form><div>${customer.notes.map(n=>`<article class="note"><p>${esc(n.body)}</p><small>${esc(n.author)} · ${date(n.created_at)}</small></article>`).join('')}</div>`;
  openDialog('customer-dialog');
 }catch(error){toast(error.message);}
}
function editProduct(id){
 const p=catalog.find(p=>p.id===id)||{name:'',price_cents:0,stock_quantity:0,category:'Desk',description:'',art:'notebook'};
 $('edit-product-id').value=id||'';$('edit-name').value=p.name;$('edit-price').value=(p.price_cents/100).toFixed(2);$('edit-stock').value=p.stock_quantity;$('edit-category').value=p.category;$('edit-description').value=p.description||'';$('edit-art').value=p.art;$('product-editor-heading').textContent=id?'Edit product':'Add product';openDialog('edit-product-dialog');
}
// Delegate UI actions; all server-controlled content is escaped before insertion.
document.addEventListener('click',async event=>{
 const target=event.target.closest('button,a');if(!target)return;
 if(target.matches('[data-close]'))target.closest('dialog').close();
 if(target.dataset.product)showProduct(Number(target.dataset.product));
 if(target.dataset.add)addToCart(Number(target.dataset.add));
 if(target.dataset.quantity)adjustQuantity(Number(target.dataset.quantity),Number(target.dataset.delta));
 if(target.dataset.remove&&!checkoutBusy){cart.delete(Number(target.dataset.remove));pendingKey=null;persistCart();renderCart();}
 if(target.matches('[data-continue]'))$('cart-dialog').close();
 if(target.matches('[data-reset-search]')){category='All';$('product-search').value='';document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('selected',b.dataset.category==='All'));renderCatalog();}
 if(target.dataset.category){category=target.dataset.category;document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('selected',b===target));renderCatalog();}
 if(target.dataset.auth)configureAuth(target.dataset.auth);
 if(target.dataset.demo){
  const btn=target;btn.disabled=true;
  try{await authenticate(target.dataset.demo,'LearningStore2026!');}catch(error){$('auth-error').textContent=error.message;}finally{btn.disabled=false;}
 }
 if(target.id==='checkout')await checkout();
 if(target.id==='sign-out')signOut();
 if(target.dataset.desk){deskTab=target.dataset.desk;document.querySelectorAll('[data-desk]').forEach(b=>b.classList.toggle('selected',b===target));$('desk-search').value='';renderDesk();}
 if(target.dataset.customer)await openCustomer(Number(target.dataset.customer));
 if(target.dataset.editProduct)editProduct(Number(target.dataset.editProduct));
 if(target.matches('[data-new-product]'))editProduct(null);
 if(target.matches('[data-login-orders]'))requireLogin(()=>showRoute('orders'));
 if(target.dataset.cancel){
  target.disabled=true;
  try{await api(`/api/orders/${target.dataset.cancel}/cancel`,{method:'POST'});await loadCatalog();await renderOrders();toast('Order cancelled. Stock has been restored.');}catch(error){toast(error.message);target.disabled=false;}
 }
});
$('product-search').addEventListener('input',renderCatalog);$('product-sort').addEventListener('change',renderCatalog);
$('cart-button').onclick=()=>{renderCart();openDialog('cart-dialog');};
$('account-button').onclick=()=>{
 if(!user){configureAuth('login');afterLogin=null;openDialog('auth-dialog');}
 else{$('profile-name').value=user.display_name||user.username;$('profile-email').value=user.email||'';openDialog('profile-dialog');}
};
function signOut(){
 token=null;user=null;afterLogin=null;
 clearPrivateViews();
 $('crm-view').hidden=true;$('orders-view').hidden=true;$('shop-view').hidden=false;
 updateHeader();closeDialogs();
 location.hash='shop';showRoute('shop');
 toast('You’re signed out. See you soon.');
}

$('auth-form').addEventListener('submit',async event=>{
 event.preventDefault();const submit=$('auth-submit');buttonDisabled(submit,true,'One moment…');$('auth-error').textContent='';
 try{await authenticate($('username').value,$('password').value,authMode==='register');}catch(error){$('auth-error').textContent=error.message;}finally{buttonDisabled(submit,false,authMode==='register'?'Create account':'Sign in');}
});
$('profile-form').addEventListener('submit',async event=>{
 event.preventDefault();const btn=event.submitter;btn.disabled=true;
 try{user=await api('/api/me',{method:'PATCH',body:JSON.stringify({display_name:$('profile-name').value,email:$('profile-email').value})});updateHeader();$('profile-dialog').close();toast('Your details are saved.');}catch(error){toast(error.message);}finally{btn.disabled=false;}
});
document.addEventListener('submit',async event=>{
 if(event.target.id!=='note-form')return;
 event.preventDefault();const form=event.target,btn=event.submitter;btn.disabled=true;
 try{const id=form.dataset.customerId;await api(`/api/admin/customers/${id}/notes`,{method:'POST',body:JSON.stringify({body:new FormData(form).get('body')})});await openCustomer(id);await refreshCRM();toast('Staff note saved.');}catch(error){toast(error.message);btn.disabled=false;}
});
$('edit-product-form').addEventListener('submit',async event=>{
 event.preventDefault();const btn=event.submitter;btn.disabled=true;
 const id=$('edit-product-id').value;
 try{await api(id?`/api/products/${id}`:'/api/products',{method:id?'PUT':'POST',body:JSON.stringify({name:$('edit-name').value,price_cents:Math.round(Number($('edit-price').value)*100),stock_quantity:Number($('edit-stock').value),category:$('edit-category').value,description:$('edit-description').value,art:$('edit-art').value})});$('edit-product-dialog').close();await loadCatalog();renderDesk();toast('Product saved to the collection.');}catch(error){toast(error.message);}finally{btn.disabled=false;}
});
$('crm-refresh').onclick=async()=>{await loadCatalog();await refreshCRM();toast('Customer desk refreshed.');};
$('desk-search').addEventListener('input',renderDesk);
document.addEventListener('change',async event=>{
 const id=event.target.dataset.orderStatus;if(!id||!event.target.value)return;const value=event.target.value;event.target.disabled=true;
 try{await api(`/api/orders/${id}/status`,{method:'PATCH',body:JSON.stringify({status:value})});await refreshCRM();await loadCatalog();toast('Order status updated.');}catch(error){toast(error.message);event.target.disabled=false;event.target.value='';}
});
$('about-demo').onclick=()=>{location.hash='crm';showRoute('crm');};
window.addEventListener('hashchange',()=>{const next=location.hash.slice(1);if(['cafe','shop','orders','crm','newsstand','reading','tables'].includes(next))showRoute(next);});
// Dialogs support Escape natively and close when their backdrop is selected.
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}}));
showRoute(location.hash.slice(1)||'cafe');
initialCatalog=loadCatalog();
initialCatalog.then(()=>showRoute(location.hash.slice(1)||'cafe')).catch(error=>{$('products').innerHTML=`<div class="empty-state"><h2>We couldn’t open the collection.</h2><p>${esc(error.message)}</p><button class="secondary-button" id="reload-catalog">Try again</button></div>`;$('reload-catalog').onclick=()=>location.reload();});
updateHeader();
