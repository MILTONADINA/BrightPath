# b86 cloud delta verdict: integration 2 (pull request 983), the signal drafts route unmounted (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: the joiner's branch head `62b1f6cee45c55341c6140b0722494de976c5b38` (`git fetch origin`; `git switch --detach 62b1f6cee4`; if not fetchable,
> stop and report). The delta is `git diff fce748b611..62b1f6cee4`. Deliver ONE new branch `feature/cloud-verify-integration-2-unmount-20261222`
> cut from that head, holding ONLY `docs/evidence/cloud-verify-integration-2-unmount-report.json`; push only that branch; open no pull request;
> merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The FIX was a borrowed requirement id on the signal-inventory draft row; the CTO's ruling: UNMOUNT
that route, with no release-root edit. THE FIX claimed: `draftSignalInventory` has no `@Post`, so it is not mounted (same controller as the two that
stay; no unregistered controller, no WITHHELD list entry); its catalogue row (both copies) and its `DENY_ONLY` line are gone; a new spec
`operator-drafts.controller.mounting.spec.ts`: 404 while a sibling answers 201; not in the app's compiled routes; red with `@Post` restored.

Each with its own line in `criteria`, with file and line:
1. No row anywhere still cites the borrowed id; nothing else was unmounted or removed from a deny list; the route is really absent from the
   COMPILED app (not only from the catalogue).
2. PINS, each measured, RULE 1, `SAFE` or `NOT SAFE` PER PIN in `pin_rulings`: US-39.3 7 ids; the SoD, FR-007 and G3.3 rows drop it; fragment spec
   2 routes; G5.5 compiled 3246, typed 175; G3.4 operations 183 to 182, LOWERED BY HAND because the tool only raises (its `--check` passes at 182
   of 320): confirm 182 is what the enumeration gives and that lowering hides nothing; check-release-catalogue: entries 182, failures 0,
   unmapped_new 0, baseline unchanged.
3. BEYOND THE RULING: (a) `role-grant.resolver.BP-REVOCATION-001` "rank map is never the grant source" was red on two test-support files reading
   `user_roles`; fixed with the check unchanged (the school-nomination spec helper moved to `role-grants/testing/`; the owner-routes test's role
   seeding moved into its helper there): does the check still bite on a product file that reads `user_roles` (plant one in a scratch copy), and are
   the moved helpers test support only? (b) `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md` changed by one line (the SHA-256 of
   `release-catalogue.entries.ts`) by its generator: confirm by its check, and that no other file under `docs/product/receipts`, no register and no
   profile file changed.
Proof lines: 197 catalogue, cohort and role-grant suites, 3887 pass; contracts 11 suites, 78 of 78; backend and shared tsc 0; `[36]` `[43]` `[44]`
PASS. Run the release-catalogue folder, the mounting spec and the pinned censuses; run `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `pin_rulings`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in
or permission bypass), `follow_ups`, `not_done`. Your final message is one line starting with the verdict, then any NOT SAFE pin by name.
