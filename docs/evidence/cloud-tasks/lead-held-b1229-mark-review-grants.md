# HELD: mark-review routes admit a stored grant (ledger BM-202)

> HELD: not to be worked on until this box is replaced. Base: the staff admission head that the CTO sends (not before). Then: rules
> `docs/evidence/cloud-tasks/b86-cloud-RULES.md`, one new branch `feature/cloud-b1229-mark-review-grants`, no pull request.
> Spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with `access_grants` only.

The mark-review routes (`hod/hod.controller.ts:30`, `hod/hod-delegations.controller.ts:35`) sit behind `RolesGuard` and take no stored grant.
Bind each as ONE declaration through the staff admission hook: no second mechanism, no role label. Then the two label-admitting review specs get a
grant-only admitting case each, over the real route.
