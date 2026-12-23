# More Open Bookish Storefront

A virtual coffee house with a little storefront: coffee, cats, optional soundscapes, a private aspirations notebook, and an unhurried literary shelf.

[Visit the café](https://more-open-bookish-storefront.pages.dev/) · [Café features and reading shelf](CAFE.md)

The shop and integrated customer desk remain available. Shared conversations and live AI assistance are future integrations; the current tables offer private reflection.

## Open Book Store with integrated CRM

A working learning application built with plain HTML, CSS and JavaScript, FastAPI, and a relational SQLite database. The shopper experience and staff customer desk use the same accounts and order records.

## Start on your computer

Requires Python 3.11 or later. Unzip the project, open a terminal in `open-book-store`, then run:

```bash
python -m venv .venv
```

Activate the environment:

```powershell
# Windows PowerShell
.venv\Scripts\Activate.ps1
```

```bash
# macOS or Linux
source .venv/bin/activate
```

Then install dependencies and start:

```bash
python -m pip install -r requirements.txt
python run.py
```

Open **http://127.0.0.1:3000**. The API reference is at **http://127.0.0.1:3000/docs**. If PowerShell blocks activation, use `.venv\Scripts\python.exe -m pip install -r requirements.txt` and `.venv\Scripts\python.exe run.py` directly; no execution-policy change is needed.

`run.py` creates a local database and random signing secret inside `.local/`. Both survive restarts. The secret, database, real account data, and any virtual environment are excluded from the downloadable source archive.

## Explore both roles

Select **Sign in**, then **As a shopper** or **As a store manager**. These are synthetic accounts created only by the local demo launcher. They share the demonstration password `LearningStore2026!`; do not reuse it for a real account.

| Role | Username | What to try |
|---|---|---|
| Shopper | `shopper` | Filter products, search, inspect details, change bag quantities, place a test order, view or cancel your own order, update your profile. |
| Store manager | `store_manager` | Open **Customer desk**, inspect customers and order totals, save a staff note, advance an order status, edit inventory or add a product. |

You can also create separate customer accounts through the sign-in dialog. Passwords require 12–128 characters. Tokens expire after 15 minutes and stay in browser memory, so refreshing the page requires signing in again. Only bag contents and an order retry key are kept in session storage.

**No payment, email or shipping service is connected.** Placing an order writes real records in your local demo database and reserves stock, but collects no money and ships nothing. Use synthetic information. The demonstration manager can see customer profiles and staff notes; customers cannot access these staff endpoints.

## How the full stack connects

1. The browser fetches the public catalog through `/api/products`; HTML/CSS/JavaScript render responsive product cards and cart controls.
2. FastAPI verifies credentials and signs short-lived JWTs. Protected routes derive identity from the verified token.
3. Order submission uses server-side product prices and an idempotency key. A single transaction conditionally reduces inventory and records all order lines; failures roll back everything.
4. The customer desk reads those same relational records to calculate customer/order summaries and show history. Staff notes are separate records with an author and timestamp.
5. Cancellation before shipping restores stock once. Allowed status changes are enforced in the backend.

Money is stored as integer cents. Order lines preserve prices at purchase. Current catalog stock is distinct from historical ordered quantity. Queries use bound parameters; `queries.sql` contains both assignment queries. SQLite serializes writers with `BEGIN IMMEDIATE`; this is a local demonstration strategy, not a claim of high-volume production scalability.

## Code map

| File | Purpose |
|---|---|
| `main.py` | API, password hashing, token verification, authorization, schema migrations, transactions and CRM queries. |
| `run.py` | Local launch, persistent secret and synthetic demo accounts. |
| `catalog.py` | Eight sample products. |
| `static/index.html` | Store, account dialogs and staff workspace. |
| `static/styles.css` | Desktop and mobile layouts, dialog styling and focus states. |
| `static/app.js` | Fetch integration, filters, cart, orders, profile editing and CRM interactions. |
| `static/art/` | Original local SVG illustrations; no external asset requests. |
| `test_shop.py` | Automated API/database regression tests using temporary databases. |
| `CRM_TEST_PLAN.md` | How the Scenario 2 team tests the integrated system. |
| `test_results.txt` | Captured automated test run. |
| `docs/` | Assignment and editable architecture/team diagrams, when included in the release archive. |

## Run tests

```bash
python -m unittest -v
```

Sixteen tests cover authentication, account isolation, invalid quantities, server-calculated totals, rollback, concurrent competition for stock, duplicate retries, SQL queries, permissions, CRM aggregation, private notes, account updates, catalog changes, and cancellation. Tests create disposable databases and never contact real customers or payment services.

Browser checks also exercised filtering, empty search results, product details, demo login, quantity changes, checkout, order history, staff access prompts, note creation and status updates. See the test plan for the observed results and remaining checks; this is not a production or performance certification.

## Before any public deployment

The demo launcher deliberately seeds known accounts and is for local exploration. Public deployment requires replacing those accounts, configuring HTTPS, secret management, login throttling, database migrations/backups, monitoring and recovery, and testing accessibility and load. Add a real payment integration only with verified provider callbacks and a payment/order state model. Freeze and audit dependency versions for the selected deployment. A hosted Python service would be needed to run FastAPI; a static host alone cannot run the backend.

The full-stack app is independent of the illustrative short code excerpts in the Word assignment. `npm` is optional; `python run.py` is the supported portable entry point.

## Free Cloudflare Pages deployment

See [cloudflare/DEPLOY.md](cloudflare/DEPLOY.md) for the Pages + Functions + D1 hosted adapter, private per-browser demo workspaces, build settings, database schema and free-plan limits. The original FastAPI implementation above remains the local/coursework version.

## Capstone-style project documentation

See the [capstone dossier](docs/capstone/README.md) for the project question, evidence, requirements, architecture diagram, ethical and sustainability considerations, illustrative code, evaluation plan and reflection. This is a documentation framework; it does not imply course approval or validated deployment.
