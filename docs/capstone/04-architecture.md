# Architecture and system design

[Back to capstone dossier](README.md)

The following conceptual interaction and data-boundary diagram is based on the repository's [café guide](../../CAFE.md), [CRM test plan](../../CRM_TEST_PLAN.md), and [deployment notes](../../cloudflare/DEPLOY.md). Confirm the storage boundary and deployment variant during evaluation; these arrows distinguish intended responsibilities, not a verified network trace.

```mermaid
flowchart LR
    V["Visitor"] --> UI["Storefront UI"]
    UI --> Cafe["Cafe interactions"]
    Cafe --> Notes["Local notebook state"]
    UI --> Shop["Shop interface"]
    Shop --> API["FastAPI shop API"]
    API --> DB["SQLite records"]
    Staff["Authorized staff"] --> CRM["CRM interface"]
    CRM --> API
    Notes -.-> Review["Validate local privacy boundary"]
```

**Design decision:** keep visitor creative activities separate from server-side shop and CRM records. Validate notebook behavior rather than assuming private content is transmitted or retained remotely. Treat CRM access and order integrity as distinct evaluation tasks. The alternate Cloudflare path has a separate deployment guide; do not infer identical feature support across hosting paths without testing.
