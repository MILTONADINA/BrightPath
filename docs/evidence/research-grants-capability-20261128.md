# Research grants: capability-gated route made usable and complete (2026-11-28)

Branch `fix/research-grants-capability-complete-20261128`, after merging
`origin/dev` `5f3e085569` (merge `73f3c68841`; two conflicts in
`apps/portal/src/lib/api/backend-api-client.ts` and
`packages/shared/src/api/client.ts` resolved by keeping both sides:
`rederiveCsrfToken` from this branch and `mayReplay` from dev).

Follows section 1 of `docs/evidence/live-defects-from-old-reviews-20261128.md`
(research.grant.issue required, self-grant refused, capability migration
deferred).

## What was wrong

1. The database CHECK `research_capability_grants_capability_check` admitted
   only four ids, so no row could hold `research.grant.issue` and
   `POST /university/research/:id/grants` refused every caller.
2. Feature 77 never named `research.grant.issue`, who may hold a grant, or how
   a research data purpose grant ends.
3. Nothing revoked a research data grant or let it expire: `research_data_grants`
   had only `active`, so a `participant_data` grant was permanent.
4. The holder id was not validated: any id, including one of another tenant or
   of a sibling school only, could be named.
5. The grant routes built their authorization context from an impersonated
   `sub` (feature 05 FR-016 refuses grant authority while impersonating).
6. `university-research-grants.controller.response-shape.spec.ts` built the
   service without its capability dependency and failed at HEAD.

## Commits

| Step | Commit | Change |
|------|--------|--------|
| 1 spec | `e825849336` | Feature 77 FR-024; API rows; audit events; Roles row; Open Questions row |
| 2 migration | `1cc22d3a33` | `20261128110000_research_grant_issue_capability` widens the CHECK by exactly `research.grant.issue`; gate [73] revert-first lists of 124152, 124241, 124256 regenerated (comment lines only) |
| 3 revoke/expiry | `3e751ab375` | `20261128110100_research_data_grant_lifetime`; revoke route; expiry; current-grant reads; impersonation refusal |
| 4 holder | `3dc97365e0` | `assertGrantHolder` |
| 4 follow-up | `822a6e3489` | drafts/grants spec seeds the holder membership (the step 4 commit broke one case there) |

## Spec decisions (step 1)

The capability id `research.grant.issue` is the CTO's ruling (vocabulary gap,
not behaviour). `tools/workers/reserve-inv.py` does not exist in this
repository (`ls tools/workers/` printed `ls: tools/workers/: No such file or directory`), so the row uses
the feature's next FR number, FR-024.

How a grant ends: feature 77 says only "examiners and external reviewers
receive purpose-scoped, expiring access only" (Security, Least privilege) and
"Draft access, participant data access and examiner access are separate
purposes with separate grants; no ambient inheritance" (Purpose partition).
`BLUEPRINT.md` says "collaborators do not gain ambient access to underlying
research data"; OWNER-GRANT-001 says "authority is per catalogued operation,
scope and effective dates in each grant". None says how a research data grant
ends, so the minimum was built and recorded as a deny-by-default choice in the
feature's Open Questions table (owner: product owner with the academic board,
LB-07):

- optional issuer-set `valid_to`, which must be in the future
  (`RESEARCH.INTERVAL.INVALID` otherwise); absent, the grant lasts until revoked;
- revocation by any holder of `research.grant.issue` in the project's school,
  idempotent by `intent_id`, audited `research.grant.revoked`;
- every purpose read (participant-data check, draft partition, publication
  disclosure) accepts only `active`, unrevoked, unexpired grants, so revocation
  and expiry take effect on the next request;
- an expired grant is closed (`active = false`) before a re-issue and never
  reactivated.

Holder rule (FR-024): "The holder MUST be a principal with a role membership
in the same tenant covering the project's school; an unknown holder and a
holder of another tenant or school MUST be refused with one identical,
non-disclosing response." Implemented as a `user_roles` read by user, tenant
and (school or tenant-wide row); the role label is not read (FR-022 "role rank
MUST NOT grant access"). Refusal: 404 `RESOURCE.NOT_FOUND` "Grant holder not
found", audited `research.grant.denied` `HOLDER_NOT_ELIGIBLE` with no holder id.

## Routes

| Route | Authority | Refusals |
|-------|-----------|----------|
| `POST /university/research/:id/grants` | `research.grant.issue` in the project's school | 404 project outside tenant/school; 403 `RESEARCH.AUTHORITY.MISSING`; 409 `RESEARCH.CONFLICT.OF_INTEREST` (self-grant); 404 holder; 400 `RESEARCH.INTERVAL.INVALID`; 409 `RESEARCH.INTENT.CONFLICT`; 403 `AUTH.IMPERSONATION.DENIED` |
| `POST /university/research/:id/grants/:grantId/revoke` (new) | `research.grant.issue` in the project's school | 404 project; 404 `RESOURCE.NOT_FOUND` grant outside tenant/school/project; 403 `RESEARCH.AUTHORITY.MISSING`; 409 `RESEARCH.INTENT.CONFLICT`; 403 `AUTH.IMPERSONATION.DENIED` |
| `GET /university/research/:id/participant-data/access` | a current `participant_data` grant | 404 project; 403 `RESEARCH.AUTHORITY.MISSING`; 403 `AUTH.IMPERSONATION.DENIED` |

The revoke route has a validated DTO (`RevokePurposeGrantDto`), Swagger
decorators and the module's rate limiting (the shared global throttler; no
research route carries a per-route `@Throttle`). No new error code was needed.
Self-grant does not apply to revoke or the access check. `backend/openapi.json`
is regenerated at integration and is not committed here;
`backend/operation-catalogue.json` was regenerated by
`node scripts/generate-operation-catalogue.mjs`. The generated
`university-research-grants.controller.delegation.spec.ts` was not regenerated:
its generator needs a full coverage summary (whole-suite run, out of scope).

## Verification run in this job

- `jest 'src/university/.*research' --maxWorkers=3`: 86 suites, 525 tests pass.
- New `university-research-grants.FR-024.spec.ts` (in-memory Prisma that applies
  the predicates sent): right school, sibling school 404, other tenant 404, no /
  expired / revoked capability refused, self-grant refused, expired / revoked /
  inactive / sibling / other-tenant data grant refused, revocation refused on the
  next request, holder rules, impersonation refused on all three routes.
- Mutation proofs (each restored with `git show HEAD:path > path`):
  - capability check removed from issue and revoke: 6 tests fail;
  - revoke school predicate widened (`organization_id` dropped): 1 test fails
    ("a grant filed under a sibling school: 404, unchanged");
  - holder check dropped: 2 tests fail.
- PGlite whole chain: `research_grant_issue_capability.test.mjs` 5/5 (the id
  stores; refused on the chain without the file; unknown ids still 23514) and
  `research_data_grant_lifetime.test.mjs` 5/5; `whole_chain_prisma_parity` and
  `restore_note_dependencies` pass.
- `tsc --noEmit -p backend/tsconfig.build.json` exit 0; eslint
  `--max-warnings=0` on every changed backend file exit 0.
- `check-migration-rls`, `check-migration-review`,
  `check-restore-note-dependencies --check`,
  `add-migration-review-declarations --check`, `check-tenancy-invariants`,
  `scan-capped-result-completeness`, `operation-catalogue.test.mjs` (23/23) and
  `check-spec-traceability` pass on the final tree. The Semgrep invariants
  ratchet passed (0 findings, baseline 0) on the tree after the step 3 commit;
  it was not re-run after step 4.

Not run: the canonical backend runner and the whole backend suite (owned by
the canonical runner), `bash scripts/ci-local-gates.sh`.

## Open for the owner

- FR-024 lifetime choice (Open Questions row): is a mandatory maximum lifetime,
  or revocation limited to the original issuer, required?
- Who holds `research.grant.issue` stays OWNER-GRANT-001: no API issues a
  capability grant, so every issuance is still refused until one is recorded.
- The other capability-gated research routes (for example
  `university-research-ethics.controller.ts`) build their context with
  `universityAuthorizationContext` directly and do not refuse an impersonated
  request; not changed here.
- `/university/*` remains `BP-TERTIARY` `LATER_TRANCHE`: release-refused.
