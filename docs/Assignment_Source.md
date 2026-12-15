# Building and Testing a Store with Integrated CRM

An imagined conversation between Richard Feynman and Anand Sandhinti. All dialogue is original. Scenario 1 builds a store with an added CRM; Scenario 2 examines team responsibilities through testing.

## Scenario 1 Building the e commerce platform

### Question 1 Product listings and data fetching

Feynman: Explain the shop as though I want to buy a toaster, not attend a framework convention.

Anand: HTML supplies headings, product articles, prices, and buttons. CSS Grid adapts the listing to narrow screens. JavaScript renders products, updates cart quantities and totals, and disables unavailable items. Loading, empty, and error states provide feedback through an accessible status region. Product text is escaped before insertion. Dutt’s (2023, Chapter 8) client–server–database implementation connects these layers; our web example uses FastAPI.

```
<main>
  <h1>Products</h1>
  <p id="message" role="status"></p>
  <section id="products" aria-label="Products"></section>
</main>
<style>
#products { display: grid; gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); }
</style>
```

Feynman: How does the toaster get from the database onto the screen?

Anand: Fetch requests JSON without reloading the page. I would check the HTTP status and response structure before rendering; Fetch does not reject merely because the server returns an HTTP error (Mozilla, n.d.). The full store adds field validation and rendering.

```
async function loadProducts() {
  try {
    const r = await fetch('/api/products', {cache: 'no-cache'});
    if (!r.ok) throw new Error('Products unavailable');
    const data = await r.json();
    if (!Array.isArray(data)) throw new Error('Invalid response');
    catalog = data; renderCatalog();
  } catch (e) { document.getElementById('message').textContent = e.message; }
}
```

Anand: Public products use ETags and short-lived caching; account and order responses use no-store. Checkout rechecks stock and prices, because yesterday’s cached toaster cannot satisfy today’s customer.

### Question 2 FastAPI orders and authentication

Feynman: Give the backend a job description.

Anand: Install FastAPI and Uvicorn, create main.py, and run uvicorn main:app --reload locally. Decorated functions define routes; /docs provides interactive documentation (FastAPI, n.d.-a). This miniature server introduces the setup. The store expands it with database-backed registration, login, catalog management, accounts, orders, and CRM.

```
from fastapi import FastAPI
app = FastAPI()
@app.get('/api/products')
def products():
    return [{'id': 1, 'name': 'Toaster',
             'price_cents': 3500, 'stock_quantity': 4}]
```

Anand: Registration stores salted password hashes; login issues expiring, signed bearer tokens. Protected routes derive identity from the validated token, and staff authorization protects catalog updates. Customers cannot select another account by changing user_id. FastAPI’s tutorial distinguishes hashing from token authentication (FastAPI, n.d.-b). Our store uses scrypt and browser-memory tokens; deployment also requires HTTPS, managed secrets, and login throttling.

Feynman: And if two shoppers reach the last toaster simultaneously?

Anand: The server validates positive quantities, loads authoritative prices, and conditionally reduces stock inside one database transaction. It records the order and line items, committing everything together or rolling back on failure. Integer cents avoid floating-point money errors. An idempotency key makes retries return the existing order. Permitted statuses progress from placed to processing, shipped, and completed; cancellation before shipping restores stock. The local demonstration records orders without collecting payment.

### Question 3 Relational queries

Feynman: Show me the records without returning the entire database and hoping for the best.

Anand: I assume users(id), products(id, name, price_cents, stock_quantity), orders(id, user_id, created_at, status), and order_items(order_id, product_id, quantity, unit_price_cents). First, retrieve every product, including unavailable ones:

```
SELECT name, price_cents / 100.0 AS price,
       stock_quantity,
       CASE WHEN stock_quantity > 0 THEN 'In stock'
            ELSE 'Out of stock' END AS availability
FROM products
ORDER BY name;
```

Anand: Then join orders to their products through order_items, following relational join principles (PostgreSQL Global Development Group, n.d.):

```
SELECT o.id AS order_id, o.created_at, o.status, p.name,
       oi.quantity AS quantity_ordered,
       p.stock_quantity AS quantity_available,
       oi.unit_price_cents / 100.0 AS price_at_purchase
FROM orders AS o
JOIN order_items AS oi ON oi.order_id = o.id
JOIN products AS p ON p.id = oi.product_id
WHERE o.user_id = :user_id
ORDER BY o.created_at DESC, o.id DESC, p.name;
```

Anand: The driver binds :user_id from the authenticated account. Quantity ordered is historical; quantity available is current inventory. The captured purchase price remains stable when catalog prices change.

Anand: I would connect a staff-only CRM to the store’s accounts and orders, adding customer profiles, order totals, and service notes. Customers see only their own records. Shared data avoids manual re-entry; role-based API checks keep staff notes private.

[Editable figure 1](Unit5_FullStack_CRM_Diagrams.drawio)

## Scenario 2 Delivering the retail CRM

### Question 4 Architect and developer collaboration

Feynman: How do architects and developers avoid building two different systems in the same meeting?

Anand: They agree on measurable latency, availability, recovery, and integration targets, then translate each into acceptance tests. The architect defines module boundaries and data contracts; developers prototype alternatives and implement versioned APIs. With testers, they review risks before coding: duplicate customer imports, source outages, stale records, and unauthorized access. Profiling guides indexing and pagination; load and failover tests evaluate replicas and recovery. Decision records capture choices and supporting test evidence. Our store illustrates these concerns; Scenario 2 requires validation at the larger retailer’s scale.

### Question 5 Project management

Feynman: Is the project manager’s job to announce that everything is urgent?

Anand: The manager estimates costs with the team, schedules dependencies and milestones, and compares actual spending with budget. They coordinate source-system access, track risks, and negotiate scope when forecasts slip. Testing needs explicit capacity and time for fixes, rather than whatever remains on Friday afternoon. Acceptance criteria and release reviews protect quality alongside deadlines. Summers (2020, pp. 89–91) emphasizes supportive management and communication. I would apply this by removing blockers, reporting quality risks honestly, and agreeing on a smaller tested release when the full scope cannot be delivered safely.

### Question 6 Testing throughout delivery

Feynman: When should testers arrive, and can they promise a defect-free CRM?

Anand: Testers join during requirements and design to clarify acceptance criteria. Developers write unit tests; testers collaborate on API, integration, migration, end-to-end, usability, security, and load tests. For the CRM, they reconcile imported customer counts, simulate unavailable data sources, verify staff permissions, and measure recovery against agreed targets. Business users validate workflows before release. Reproducible defect reports provide steps, expected results, logs, and severity; developers fix causes, and testers verify fixes and add regression coverage to CI. Our store’s automated tests cover ownership, stock conflicts, rollback, duplicate retries, CRM totals, and staff-only notes. These checks do not establish production-scale performance. Testing reduces risk but cannot guarantee zero defects; release decisions require agreed exit criteria and production monitoring.

[Editable figure 2](Unit5_FullStack_CRM_Diagrams.drawio)

See the Word document for the complete linked reference list.
