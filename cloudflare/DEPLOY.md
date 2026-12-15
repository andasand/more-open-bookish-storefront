# Deploy the working demo on Cloudflare Pages Free

The original Python/FastAPI project remains available locally. This adapter serves the same interface from Pages, implements the API in a JavaScript Pages Function, and stores records in D1. It does not attempt to run a Python server on a static host.

## Free-plan scope

Use Cloudflare Workers Free and D1 Free; no paid upgrade is required for a small demonstration. Pages Functions consume the Workers Free request quota; D1 has separate read/write/storage quotas. Once free limits are exhausted requests can fail until reset. If the account is already on a paid plan, review that account's billing separately rather than assuming a new app makes the account free.

Official pricing: https://developers.cloudflare.com/pages/functions/pricing/ and https://developers.cloudflare.com/d1/platform/pricing/

## Create the database

1. In the Cloudflare account, open **Storage & databases → D1 SQL Database**.
2. Create a database named **more-open-bookish-storefront** using the free option.
3. Open its SQL console and execute the complete contents of **cloudflare/schema.sql**. It creates tables, indexes and the inventory/order triggers. This is an initial schema, not a destructive migration.

## Connect Pages to GitHub

1. Open **Workers & Pages → Create application → Continue to Pages → Import an existing Git repository**. Cloudflare may recommend Workers; choose Pages for a `pages.dev` hostname.
2. Authorize only the needed repository: **andasand/more-open-bookish-storefront**.
3. Set production branch **main**, framework preset **None**, build command **npm run build**, and output directory **dist**. Leave the root directory at the repository root.
4. Set **NODE_VERSION=22** if the build environment requires a Node version override. The build has no npm package dependencies.
5. Deploy. A database binding is still needed for the API to work.
6. In the Pages project, open **Settings → Bindings → Add → D1 database**, name the binding **DB**, and select the database above. Apply it to production; use a separate empty D1 database/schema if configuring preview deployments too.
7. Redeploy the current production commit. Visit `/api/health` and verify `ok: true`, then test the catalog, both demo roles, checkout and CRM.

No signing secret needs to be pasted into the dashboard. Hosted sessions use cryptographically random opaque tokens; only their hashes are stored in D1.

## Hosted demo isolation

Each browser receives a random, HttpOnly, Secure, SameSite=Strict workspace cookie. The database scopes users, products, orders and notes to that workspace. Manager and shopper demonstration accounts are created separately for each workspace, so visitors cannot open another browser's customer records or alter its inventory. New customer signups are also scoped to that browser workspace. This is a teaching sandbox, not cross-device customer account hosting.

Workspace cookies expire after seven days. Expired workspaces are cleaned up in bounded batches when new workspaces are created. Bearer tokens expire after 15 minutes. Use fictional data: real payments, delivery and outbound emails are not connected.

## Local adapter checks

Use Node 22.13 or newer (Node 24 also works):

```bash
npm run test:cloudflare
npm run build
```

The 14 adapter tests use real SQLite constraints/triggers behind a local adapter for D1's documented statement and atomic-batch interface. They do not replace smoke testing on Cloudflare's runtime. The Python suite remains `python -m unittest -v`.

The public catalog is private to the workspace and uses `Cache-Control: no-store`; it intentionally differs from the globally cacheable local Python catalog. Static files bypass API execution through `_routes.json`.

## Data correctness

D1 `batch()` commits an order and all lines together. A trigger conditionally reserves stock and aborts the entire batch if stock is insufficient. Another trigger validates lifecycle transitions and restores inventory once on cancellation. Prices are read inside the transaction; duplicate idempotency keys return the original order only when the payload matches. Browser credentials/roles cannot select another workspace.

## Relevant files

- `schema.sql`: tables, indexes and transaction triggers.
- `worker.mjs`: hosted API and isolated sessions.
- `catalog.mjs`: initial sample goods.
- `build.mjs`: assembles `dist/` with the frontend, API and headers.
- `worker.test.mjs`: hosted adapter regression checks.
