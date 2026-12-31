# Self sign-up branch: parked 2026-12-23

No pull request (CTO, 2026-12-23): the branch finishes no roadmap item and no
counting piece depends on it. Self sign-up cannot be completed through the
portal in any runtime: the only sign-up page is mounted in development builds
(`apps/portal/src/routes/public.routes.tsx:58`), the confirmation code goes to a
memory mailbox in the backend process, and school opening is refused until the
price list binds published trial terms
(`backend/src/signup-integration/signup-integration.module.ts`).

## Open before any merge

- Gate [72]: 15 `FR-014 CLOSED_CLASS_CONTRACT_UNREVIEWED` findings. They wait
  for the independent per-table verdict. Nothing is recorded as debt. The same
  review clears gate [62] (twelve tables) and the G3.4 census of gate [17].
- Wire contract: `school_trial_payments.amount` is written and never returned.
  No API reads it (`TrialLifecycleService.payment` has no controller), so there
  is no response property to declare. No baseline entry was added.
- Gates [28] and [60] name nine files this branch does not have (below).
- The owner's register row `BP-TENANT-SELF-SIGNUP-001` and the ADR-007
  pre-principal admission (blocks-main BM-041, BM-049).

## `scripts/ci-local-gates.sh` against `origin/dev`

Unchanged here. Every difference from `dev` is an addition by this branch:

| Where | Added | Missing on this branch |
|---|---|---|
| Real PostgreSQL proofs | the two-connection payment proof | none |
| [21] | a Vitest run of eight sign-up screens and clients | none |
| [28] | 37 backend specs and one repo-contract test | 8: `src/platform-pricing/platform-pricing.service.spec.ts` and seven `src/platform-payments/*.spec.ts` |
| [60] | two chain proofs, two persistence runs, one price-list run | 1: `docs/evidence/platform-price-list-persistence.test.mjs` |
| Practice | nine node test floors and two mutation proofs | none |

Removing only the nine dead names would not make [28] and [60] identical to
`dev`: their other additions name files that exist and prove sign-up. Removing
the whole added blocks would make them identical and would also drop those
proofs from the gate. `git diff origin/dev -- scripts/ci-local-gates.sh` shows
the exact text.
