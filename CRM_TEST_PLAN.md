# Testing the store and CRM together

Scenario 1 supplies a concrete system. Scenario 2 uses it to explain how architects, developers, a project manager and testers collaborate. This small prototype does not establish that a large retailer's availability or scale requirements have been met.

## Quality responsibilities

| Role | Before implementation | During delivery | Release evidence |
|---|---|---|---|
| Architect | Define API/data contracts, permission boundaries, latency and recovery targets. | Review design risks and test findings; adjust bottlenecks with developers. | Documented trade-offs and evidence that required quality targets are met. |
| Developers | Review acceptance examples and technical feasibility. | Write unit/API tests, implement fixes and add regression coverage. | Passing builds and tests linked to changes. |
| Project manager | Budget testing time, environments, source access and realistic milestones. | Track quality risks and defect trends; negotiate scope instead of silently removing tests. | Agreed scope, unresolved-risk assessment and a release decision. |
| Testers | Join requirements/design; identify failure cases and acceptance criteria. | Verify integration, security, data reconciliation, usability and fixes with developers. | Reproducible test results and known limitations; no promise of zero defects. |

## Automated regression evidence

Run `python -m unittest -v`. The captured run contains **16 passing tests**. Each test uses an isolated database, fresh customer accounts and a separate administrator.

| Risk | Check |
|---|---|
| Customer data crosses accounts | Customers see only their own orders; staff-only CRM routes return 403 to customers and 401 without authentication. |
| Login or token abuse | Wrong passwords and expired/malformed tokens are rejected; stored hashes do not contain the password. |
| Overselling or partial orders | Concurrent buyers compete for the final unit; a failed line rolls back earlier stock changes. |
| Duplicate network retries | Same account/key/body returns one order; changed body conflicts; keys are scoped by account. |
| Tampered totals | Prices are loaded on the server rather than accepted from the browser. |
| Invalid input | Nonpositive or fractional quantities, bad profile input and blank/oversized notes are rejected. |
| Staff notes distort customer totals | Multiple notes do not multiply order sums; cancelled order values are excluded. |
| Private staff notes leak | Customers cannot read CRM detail or create notes; notes are absent from the customer profile API. |
| Invalid lifecycle updates | Disallowed status transitions fail; cancellation restores inventory only once. |
| Wrong customer cancels an order | Another customer's order returns 404 and remains unchanged. |
| Inventory changes are inconsistent | Administrator edits appear in the catalog and become the authoritative checkout price. |
| SQL joins return misleading quantities | Queries distinguish purchased quantity, current stock and price at purchase. |

## Browser checks observed during development

- Category filtering reduced the catalog to the three desk products.
- A nonmatching search displayed an empty state with a reset control.
- Product details displayed price, description and stock.
- Shopper demo sign-in displayed the customer identity.
- Changing a notebook quantity from one to two changed the estimate from $18 to $36.
- Placing the test order created order #0001 with two notebooks and a $36 total.
- A customer opening the staff workspace encountered the staff sign-in requirement.
- Manager sign-in showed that same order/customer and a $36 CRM total.
- A synthetic service note was saved with its author and timestamp.
- Updating the order to processing changed the staff order list.
- Editing mug stock from 18 to 19 persisted in the inventory table.
- Signing out returned to the shop, cleared private CRM detail/table content, and hid the staff view.

The browser steps are manual observations via the development browser, not a checked-in automated end-to-end suite. Browser UI registration, mobile viewport behavior, screen-reader use, integration outages and production load/recovery remain separate checks.

## Next tests for a larger retail CRM

1. Reconcile counts and field values for imports from every source, including duplicates and malformed records.
2. Make one upstream source unavailable; verify retries, visible staleness and recovery without duplicate customers.
3. Measure response percentiles, error rates, throughput and database contention using representative data and agreed traffic profiles.
4. Exercise replica/failover behavior and backup restores; compare recovery time and lost-data windows with agreed targets.
5. Complete keyboard, screen-reader and mobile viewport checks across the supported devices.
6. Have retail users perform real workflow acceptance tests in a staging environment with synthetic or approved test data.

Agree on exit criteria before the release: required workflows pass, no unresolved critical security/data-integrity defects, and measured performance/recovery results meet the targets. Record any accepted residual risks. Avoid turning an arbitrary percentage of passing tests into a guarantee of quality.
