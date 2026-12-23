# Implementation and milestones

[Back to capstone dossier](README.md)

1. Map visitor and CRM journeys separately.
2. Verify storage boundaries.
3. Test synthetic checkout and unauthorized role actions.
4. Review keyboard and audio controls.

**Illustrative code example** — original teaching snippet, not a claim that the repository uses this exact code. It has not been executed for this documentation change.

```javascript
// Illustrative integer-cent subtotal; not the current checkout API.
const subtotal = items => items.reduce((total, item) => total + item.unitCents * item.quantity, 0);
```

Use small reviewable changes with explicit tests; preserve the current implementation and applicable milestone and deployment restrictions.
