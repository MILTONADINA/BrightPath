# HELD: finance list reads by stored grant, then the three pickers (items 5, 9, 6)

> HELD: not to be worked on until this box is replaced. Base: the staff admission head that the CTO names when its delta 2 is accepted (not before).
> Then: rules `docs/evidence/cloud-tasks/b86-cloud-RULES.md`, one new branch `feature/cloud-b1229-finance-grant-reads`, no pull request.
> Spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with `access_grants` only.

ROADMAP ITEMS 5, 9, 6. Read `b1229-finance-pickers-report.json` on `feature/cloud-b1229-finance-pickers` (head `32d83c2f9b`) first: it names the
list reads that refuse a grant-only finance holder behind the three remaining typed ids (fee item, fee draft, record settlement).
1. Admit a stored finance grant on exactly those list reads, each as ONE declaration through the staff-grant routes hook of the staff admission
   branch: no second mechanism, no role label.
2. A real-route test per read: a grant-only holder gets the list; a holder of another school's grant gets nothing; no grant: refused.
3. Then the three pickers in the portal.
Do NOT touch fee structure publish or fee lines: a Mac builder owns those (the fee publish fix).
