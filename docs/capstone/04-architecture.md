# Architecture and system design

[Back to capstone dossier](README.md)

The following is a conceptual evidence map for the project, not a claim of deployment. Components and transitions must be confirmed against the existing artifacts or marked as planned/historical.

```mermaid
flowchart TD
    N0["Visitor interface"] --> N1["Cafe and local notebook"]
    N1["Cafe and local notebook"] --> N2["Shop API"]
    N2["Shop API"] --> N3["SQLite records"]
    N3["SQLite records"] --> N4["Role-restricted CRM"]
    N4["Role-restricted CRM"]
```

**Design decision:** prefer explicit boundaries and traceable inputs/outputs over introducing unnecessary new components; review alternatives against the research question, requirements, effort and risk.
