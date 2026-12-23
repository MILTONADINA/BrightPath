# Alumni governed policy builder, 2026-12-22

Verdict: PARTIAL. J173 and J176 have their lifecycle and persistence in `backend/src/alumni/governed-policies/`. Nothing is wired, mounted, catalogued, deployed or migrated outside the in-process proof.

The machine-readable record of criteria, red and green lines, checks, handoffs and lessons is `docs/evidence/module-build-alumni-policies-r2-report.json`.

## Jobs

| Job | What it does | Tests (last line) | Break-and-restore proof |
| --- | --- | --- | --- |
| J173 quiet hours | School-supplied proposal, named-approver publication (never own work), append-only versions, dispatch and bound-version reads | `Tests:       21 passed, 21 total` (whole folder) | Scope removed from the draft query: another school published; restored, hash equal |
| J176 feedback grants | Participant's exact grant, appended withdrawal, locked response handoff, in-force grant read | same run | Participant refusal disabled: an approver created a grant; restored, hash equal |

## Patterns followed

- `backend/src/institution-rules/institution-rules-scope.helper.ts:143` append with expected version and replay.
- `backend/src/alumni/alumni-communication-consent.helper.ts:109` row and audit in one transaction.
- `backend/src/alumni/alumni-consent-dispatch.helper.ts:107` effective policy chosen at dispatch.
- `backend/src/alumni/alumni-event-feedback.helper.ts:105` and `:184` participant binding and exact grant.
- `backend/src/common/natural-key-lock.helper.ts:10` transaction-scoped lock.

## Not built

- Import or backfill of existing quiet-policy rows.
- Re-grant after withdrawal or takeover of an existing grant (would change an existing row or index).
- Representative or minor consent and retention (counsel).
- HTTP routes, clients, screens and consumer wiring (other owners; see `wiring_needed` in the report).

The real-PostgreSQL regression was not run: it needs Docker, which the brief forbids.
