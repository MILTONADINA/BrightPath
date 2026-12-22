# Alumni governed evidence lifecycle (J177, J178, J179), 2026-12-22

Verdict: PARTIAL. The full record (criteria with red and green lines, commands,
unbuilt rows, ports, wiring, owner actions) is
`docs/evidence/module-build-alumni-outcomes-r2-report.json`.

OUT-OF-LANE: backend/src/alumni-outcomes/alumni-outcomes.module.ts (registration);
alumni-geography.service.ts, alumni-metrics-state.helper.ts and
alumni-journeys.service.ts (must read through `readInForce` before activation);
alumni-outcomes-intent.helper.ts (Date values hash as `{}`).

| Job | What it does | Files |
|-----|--------------|-------|
| J177 | Metric values: creator submits a verified receipt, a different school-named approver publishes, consumers read the version in force | `backend/src/alumni-outcomes/governed-evidence/` |
| J178 | Coarse consented geography, withheld whole when any cell is too small | same |
| J179 | Verified journey evidence; unverified cache collapses to connected-only | same |

Storage: `supabase/migrations/20261222233000_alumni_governed_evidence_lifecycle.sql`
(two additive append-only tables).

The earlier round of this day built a one-step importer and left it uncommitted.
Its contract, grant filtering and derivations are kept; its single `append` step
is replaced by `submit` and `publish`.

Last lines:

- `Tests:       363 passed, 363 total` (src/alumni-outcomes, unit and repo-contract)
- `PRODUCT_PERSISTENCE_OK families=3 versions=2 audits=12 append_only=enforced self_publication=refused audit_failure=rolled_back`

Not proven here: multi-session PostgreSQL concurrency, the Prisma adapter against a
server, any HTTP route, hosted state.

## Round 3: the lifecycle connected (PARTIAL)

Full record: `docs/evidence/module-build-alumni-outcomes-r3-report.json`.

The metric, geography and journey readers return only the version in force, the
module registers the evidence service with bindings that refuse every step, and
`requestDigest` includes dates.

OUT-OF-LANE: `backend/src/common/graph-alumni-outcomes-international-acceptance.spec.ts`
(4 tests red) and `backend/src/alumni/alumni-stats.service.spec.ts` (1 test red)
still build the readers the old way. Both are cited as requirement proofs in
`features/anchors/BPB-ALUMNI-OUTCOMES-INTERNATIONAL.json`.
