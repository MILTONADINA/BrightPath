# Clause check for the operations pack

> The lane rule: name the clause for every behavior change, write one first when
> none fits, add no gate without a clause, and never grow `UNENFORCED`
> (`PLATFORM_INVARIANTS_SPEC.md`, `INV-VERIFY-022`). This pack changes **no
> product behavior** and edits no spec, gate, workflow or baseline. It introduces
> one tool, six documents of rules and procedures, and prepared patches. This file
> records where each new rule-like statement is governed.

## Result

- **One new clause is proposed, `INV-VERIFY-065`**, for the restore-rehearsal tool.
  It is mechanically enforced by a gate-wired suite, so it does not touch the
  `UNENFORCED` count. It is delivered as a patch, not applied
  (`pending-bound-edits/restore-rehearsal-governance.patch`; text in
  `pending-bound-edits/INV-VERIFY-065.proposed.md`). The patch records **only**
  `INV-VERIFY-065` in the two ratchet baselines. It is re-captured by
  `pending-bound-edits/regenerate-governance-patch.py`, never by
  `check-spec-traceability.mjs --update`: at `e75af030d` twelve other clauses
  (`INV-AUTHZ-028`, `INV-CONC-036`, `INV-CONTRACT-027`, `INV-CONTRACT-028`,
  `INV-SEC-021`, `INV-SEC-024`, `INV-SEC-025`, `INV-STORAGE-003`,
  `INV-TENANCY-009`, `INV-VERIFY-056`, `INV-VERIFY-057`, `INV-VERIFY-058`) are in
  the spec but not in the baselines, the checker announces them as "new clauses
  this round" and passes, and an `--update` would write all twelve into a
  protected file the owner signs. Catching those up is a separate change that
  belongs to whoever owns them, and it will collide with this one only on the
  `INV-VERIFY-065` lines.
- **No other clause is proposed.** Each remaining statement is governed by an
  existing clause or requirement, or is an operating procedure with no mechanical
  check available.
- Applied in a scratch worktree on `e75af030d` (with `scripts/ops/`,
  `BACKUP_AND_RESTORE.md` and the two `.proposed` files that the suite reads
  copied in): `node scripts/check-spec-traceability.mjs`, **without** `--update`,
  reports 239 clauses, 67 gates, 207 mechanical, 8 PROCESS, **24 UNENFORCED (the
  baseline value, unchanged)**, 239 falsifiable, `PASS`. At the base it reports 238
  clauses and 66 gates, also `PASS`.

## Statement by statement

| Statement introduced | Governed by | New clause? | How it is held |
| --- | --- | --- | --- |
| A restore rehearsal fails closed before any target exists, isolates its target, never accepts a caller-supplied connection, redacts its receipt, verifies content, and a recoverability claim cites a receipt | `BP-GLOBAL-AC-010` (a requirement; no `INV-` clause covers recovery) | **Yes: `INV-VERIFY-065`** | Gate `[66]` (hermetic suite, floor 57) once the governance patch lands; 80 recorded mutations, all killed (`INV-VERIFY-001`; harness and output in `docs/ops/mutation-proof/`). The claim half is a review obligation, stated in the clause's `Limits` |
| A dump holding secret-bearing or personal data is encrypted before it leaves the database boundary, by a job that cannot decrypt | `BP-GLOBAL-AC-007`, ADR-005 decision 3, `INV-SEC-005` (logs and responses; `UNENFORCED`) | No | The prepared workflow refuses to upload without a public key (a runtime control exercised on Linux). A mechanical check would be a test that reads `backup-database.yml`; it can only exist after the workflow patch lands, so a clause is **deferred**, not skipped: add it with that test in the same transaction if the owner wants one. A Markdown file cannot be a PROCESS control (`check-spec-traceability.mjs`), and a new `UNENFORCED` clause is forbidden |
| The backup freshness signal is a heartbeat the job sends; an absent ping alerts | `BP-OPS-READINESS-001`, `BP-GLOBAL-AC-011` | No | Owner packet `OPS-BACKUP-002`; the workflow step; alert A11 |
| Rollback only to a deployment at or above the floor; a rollback may only contain; deletion of earlier deployments | `INV-AUTHZ-028`, ADR-007, LB-10 D10-6, `HOST-AC-005` | No | Receipt fields and the cutover procedure; `OPS-ROLLBACK-001`. No mechanical check is possible for a platform setting |
| Migrate before activate; expand migrations stay compatible with the deployed writer | `INV-CONTRACT-008`, `INV-CONTRACT-026` | No | Gates `[43]`, `[52]`, `[17]` already enforce them; the runbook cites them and does not weaken them |
| The staging smoke binds to the exact deployed surface and a staging deploy never claims the production alias | `INV-VERIFY-035` | No | The prepared workflow reuses `scripts/validate-vercel-deployment-url.py`. `INV-VERIFY-035` is scoped to "portal production and staging deployment workflows"; the new workflow is a smoke, not a deployment workflow, so the clause is not widened. If the owner wants it pinned like the others, extend that clause and `scripts/test-deploy-smoke-workflows.py` in the same maintenance transaction |
| The staging smoke sends its secrets only to the two origins the owner configured (exact match with owner-set environment variables, checked before any request; each secret exposed only to the step that sends it) | `INV-SEC-019` (an allowlisted, exactly matched target for active scans: the same shape, scoped to DAST and Nuclei) | No | `INV-SEC-019` is not widened and no clause is added: the workflow is not on `main`, and a clause with no check wired to it would be `UNENFORCED` debt. The guard has its own hermetic proof, `scripts/ops/staging-smoke-guard.test.mjs` (11 tests; mutations `S01` to `S06`), which gate [30] of `scripts/ci-local-gates.sh` runs (`node_test_floor`, floor 11); `INV-VERIFY-062` requires every `scripts/**/*.test.mjs` to be executed by a registered gate, so no new clause is needed for the execution. If the owner wants a clause for the guard itself, add it when the workflow lands, with the check |
| Exported signals carry no personal data | `BP-GLOBAL-AC-011`, `INV-SEC-005`, `OWNER-TELEMETRY-001` | No | Redaction rules in `OPERATIONAL_READINESS.md` 3.3; the request-log fields are flagged as gap G1 rather than changed (no backend edit in this lane) |
| Session detection and operator controls | `AUTH-WEB-AC-009` (ADR-005), `INV-SEC-034`/`027` on the D3 branch | No | Gap G4; the operator SQL for revocation was verified on the production-matching engine against synthetic sessions |
| Cron freshness and idempotent catch-up | `HOST-AC-006`, Vercel's documented best-effort delivery | No | Gap G3; `RUNBOOKS/CRON_FAILURE.md` |
| Tree equality between the staged and the promoted artifact | `INV-VERIFY-050` (protected branch topology), ADR-004, `OWNER-ARTIFACT-001` | No | Receipt check `git rev-parse <commit>^{tree}` in `FIRST_SCHOOL_CUTOVER.md` 7.2 |
| The environment names a release needs, and the names that must be absent | `BP-GATE-AC-001`, `G-66` (no live payment credentials) | No | Receipt inventory; no mechanical check exists for platform settings |

## Why `INV-VERIFY-065` and not a family of operational clauses

A clause is only worth adding when the repository can fail a build on it. The tool
is the only new executable this lane adds, and its suite is hermetic (a stub
`docker`, real `gpg` and `gzip`), so the gate does not need a container runtime.
The operational procedures depend on Vercel and Supabase settings that no test in
the repository can read; writing clauses for them would create the kind of
unfalsifiable, `UNENFORCED` debt that `INV-VERIFY-022` exists to prevent. Their
check is the **receipt**, and the receipt format is specified in
`FIRST_SCHOOL_CUTOVER.md` section 5 and `BACKUP_AND_RESTORE.md` 7.2.

## Numbering

`INV-VERIFY-065` (granted by the reservation registry) and gate `[66]` (above the
highest gate, `[65]`, on any sibling clone) avoid `INV-VERIFY-059` (claimed by
`origin/feature/approved-requirement-disposition`), `INV-VERIFY-060` (reserved
elsewhere) and gate `[61]` (live on this branch). If either number is taken when
the maintenance transaction is built, renumber clause and gate together and re-run
`node scripts/check-spec-traceability.mjs --update`.
