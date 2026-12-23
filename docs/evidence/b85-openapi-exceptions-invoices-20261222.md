# Gate [63]: eight reviewed breaking-change entries for GET /api/v1/finance/invoices (owner decision, 2026-12-22 12:05 CST)

The owner's words: "approve the eight exception entries for the invoices route".

Commit 69eb014964 moved the invoice list to the paging envelope of `docs/architecture/specs/API_DESIGN_SPEC.md` section 1. Against
`backend/openapi.released.json` that is eight breaking changes on this one route (three query parameters removed, `data` changed
from an object to the row array, `message` and three `meta` fields removed). The route cannot keep both shapes on one path.

Change: eight entries added to `scripts/openapi-breaking-exceptions.json` (clause INV-CONTRACT-032, approver the owner, expiry
2027-03-31), and the one stale entry for the removed `before` parameter taken out. No other entry, floor or check is touched.

| Check | Exit | Last line |
|---|---|---|
| `node scripts/check-openapi-breaking.mjs` before | 1 | FAIL: 8 breaking API change(s) against backend/openapi.released.json; add a reviewed entry to scripts/openapi-breaking-exceptions.json only for an int |
| `node scripts/check-openapi-breaking.mjs --selftest` | 0 | PASS: openapi-breaking selftest (110 cases) |
| `node scripts/check-openapi-breaking.mjs` after | 0 | PASS: openapi backward compatible (1407 released paths, 1740 operations, 879 reviewed exception(s)) |
| `node --test scripts/check-openapi-breaking.test.mjs` | 0 |  |

Condition that goes with the approval: portal and backend deploy together, because the released portal reads the old shape.
