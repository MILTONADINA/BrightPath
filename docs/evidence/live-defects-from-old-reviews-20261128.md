# Four defects from old review threads: what landed and what is open (2026-11-28)

Branch `fix/live-defects-from-old-reviews-20261128`, from dev `e1c8c668d4` plus
the triage report `docs/evidence/open-pr-triage-20261127.md` (section "Real
defects found in old review threads that are still on dev").

| # | Defect | State |
|---|---|---|
| 1 | Research data grants issued on a role label (#564, `19c2db5776`) | Code fix landed; capability migration deferred (below) |
| 2 | GDPR clinical erasure cannot complete (#564, `2af4df366f`) | Not changed: spec question (below) |
| 3 | Stale cross-tab CSRF proof never recovered (#521) | Fixed |
| 4 | Password recovery revokes only the BFF store (#535) | Fixed |

## 1. Research grants: the capability migration is deferred

Update: the migration, spec row, revoke/expiry path and holder validation
landed later; see `docs/evidence/research-grants-capability-20261128.md`.

The service now requires `research.grant.issue` in the caller's tenant and
the project's school and refuses a self-grant (`RESEARCH.CONFLICT.OF_INTEREST`).
Feature 77 FR-022 ("role rank MUST NOT grant access"), FR-002 ("each dependent
action MUST require its exact current authority and purpose") and its Roles and
capabilities row ("role rank grants nothing") require this. The spec does not
name the capability id. `research.grant.issue` is the id the never-landed
#564 fix used.

The database CHECK `research_capability_grants_capability_check` still
allows only the four earlier ids, so no row can hold `research.grant.issue`
and every issuance is refused (fail closed). The route is release-refused in
any case: `/university/*` is family `BP-TERTIARY`, state `LATER_TRANCHE`
(`backend/src/common/full-platform-coverage-register.fixture.ts`).

Why the migration did not land here: a new migration that replaces the
constraint makes gate [73] `scripts/check-restore-note-dependencies.mjs --check`
fail with R1 on three applied migrations:

```
R1 20261110124152_research_ethics_suspension_and_capability.sql: revert first 20261128073425_research_grant_issue_capability (it depends on research_capability_grants)
R1 20261110124241_research_results.sql: revert first 20261128073425_research_grant_issue_capability (it depends on research_capability_grants_capability_check)
R1 20261110124256_research_examiner_appointments.sql: revert first 20261128073425_research_grant_issue_capability (it depends on research_capability_grants_capability_check)
```

Clearing this needs `scripts/migration-review-declarations.json` updated and
the generated comment headers of those three applied migrations rewritten
(`check-restore-note-dependencies.mjs --write --check`, then
`scripts/add-migration-review-declarations.mjs`). Both are outside this job's
lanes, and this job may not edit an existing migration. The migration that
was drafted and proved here (whole-chain PGlite: 4/4 tests pass) is:

```sql
BEGIN;
ALTER TABLE public.research_capability_grants
  DROP CONSTRAINT research_capability_grants_capability_check;
ALTER TABLE public.research_capability_grants
  ADD CONSTRAINT research_capability_grants_capability_check
    CHECK (capability IN (
      'research.ethics.approve',
      'research.supervisor.assign',
      'research.result.issue',
      'research.examiner.appoint',
      'research.grant.issue'
    ));
COMMIT;
```

It needs a forward-recovery note: put back the four-id CHECK (last written in
`20261110124256_research_examiner_appointments`), and first export and remove
any `research.grant.issue` rows. Owner: whoever runs the gate [73]
declarations lane.

## 2. GDPR clinical erasure: spec question, no change

Reproduced on a whole-chain PGlite replay (0 replay failures). A visit with
no version deletes (1 row). The erasure statement for a visit that has a
`clinic_visit_versions` row fails with
`23514 clinic visit versions are append-only`, and the visit row stays.
`eraseClinicalRecords()` (`backend/src/gdpr/gdpr-clinical-erasure.helper.ts:30`)
deletes `clinic_visits`. That cascades into `clinic_visit_versions`
(`20261110124007_clinic_visit_versions.sql:48`, `ON DELETE CASCADE`), whose
`BEFORE UPDATE OR DELETE` trigger always raises (`:62`). The whole erasure
transaction rolls back.

Neither spec provides an erasure path through guarded history:

- INV-TENANCY-030 (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`)
  requires a history table to be append-only through raising BEFORE
  UPDATE/DELETE/TRUNCATE triggers, to allow only declared transitions, or to
  carry a superseding-version column. It names no erasure exemption.
- `20261127010000_history_append_only_guards.sql` says: "There is no bypass:
  no session setting, no trigger-depth or missing-parent exemption ... A
  future erasure path needs its own reviewed design." The #564 fix
  (`2af4df366f`) used exactly that bypass (`pg_trigger_depth() > 1` plus a
  transaction-local `app.gdpr_erasure` setting), so re-implementing it would
  contradict the accepted guard design.
- Feature 83 FR-013: "Erasure MUST NOT overwrite immutable academic,
  financial or audit facts when retention authority requires preservation".
  US-83.11 asks for plan-based erasure with lawful exceptions. Line 543 says
  the existing one-transaction `POST /gdpr/data-erasure` is to be "replace[d]
  by plan-based erasure with exceptions before enablement".
- Feature 07 line 497: subject erasure is "Handled manually through the
  school as controller in release 1 (BP-RIGHTS-* rows are list B, disabled)".

Options for the owners (privacy / feature 83 and data / feature 14):

1. Narrow, audited, role-restricted bypass: the guard allows DELETE only
   through the FK cascade and only inside a transaction that sets a
   reviewed erasure marker, with an audit fact. This needs an amendment to
   INV-TENANCY-030 and the 20261127010000 design, because both forbid
   session-setting and trigger-depth exemptions today.
2. Redaction in place as a declared transition: `content` is replaced by a
   tombstone and every other column stays immutable. INV-TENANCY-030
   already allows declared transitions, but no spec declares this one.
3. Lawful exception: clinical history under retention authority is
   preserved and restricted. `eraseClinicalRecords()` stops deleting a
   versioned visit and records the excepted work item, as FR-013 and
   US-83.11 describe. This needs no guard change but needs counsel's
   retention decision (LB-08).
4. Keep release 1 as is: erasure stays manual and disabled (BP-RIGHTS-*
   list B). The current endpoint remains a known failing path until the
   feature 83 case model replaces it.

### Independent verification of defect 2 (corrections to the description above)

Re-reproduced on a whole-chain PGlite replay (683 migrations, 0 failures),
running `eraseClinicalRecords()`'s predicate (`tenant_id`, `student_id IN`)
against three visits of one learner:

```
erase visit with none: ok
erase visit with intent: ERROR 23514 clinic visit intents are append-only
erase visit with version: ERROR 23514 clinic visit versions are append-only
erase all visits of subject: ERROR 23514 clinic visit intents are append-only
```

- The blocker is wider than `clinic_visit_versions`. `clinic_visit_intents`
  (`20261110124247_clinic_visit_intent_ledger.sql`: `visit_id ... REFERENCES
  public.clinic_visits(id) ON DELETE CASCADE`, trigger
  `clinic_visit_intents_immutable` BEFORE UPDATE OR DELETE, always raises)
  blocks the same cascade. Every backend create path writes an intent row
  (`clinic-visit-items.helper.ts` `createClinicVisitWithItems`,
  `clinic-visit-writes.helper.ts` id-upsert path,
  `clinical-encounter-create.service.ts`), so erasure fails for any learner
  with any API-created visit, not only one with a corrected version.
- Neither table is one of the twelve guarded by `20261127010000`; each has
  its own unconditional trigger from November 10. That migration's "There is
  no bypass" text describes its own twelve tables; it binds the clinic tables
  only as the accepted design precedent, not as their own rule.
- Feature 07 states the retention rule directly, and it weighs against
  option 1: the data-class table (line 488) says of a minor's health data
  "history retained, never cascade-deleted", line 495 "history is retained
  by design (no cascading deletes of academic, financial, safeguarding or
  audit history)", line 278 "Corrected versions and refusals are retained as
  history", and line 497 names the release-1 interim as manual handling "and
  otherwise by holding the record restricted" (option 3 / 4).
- INV-TENANCY-030 has no erasure exemption. It does admit a declared-
  transition guard ("every change except those declared transitions, with
  every other column immutable"), so option 2 is admissible under the clause
  only once a specification declares the redaction transition. Neither clinic
  table has the BEFORE TRUNCATE guard the clause also requires of append-only
  history.
- `clinic_visit_intents` holds no clinical content (ids, operation, digest),
  so option 2 would apply to `clinic_visit_versions.content`, while
  `clinic_visits` (not guarded) would be redacted in place rather than
  deleted, since deleting it always cascades into the intent ledger.
- A fifth option is missing: crypto-shredding (version content encrypted
  under a per-subject key that erasure destroys). It needs no change to the
  guards but needs a key-custody design and counsel's acceptance that a
  destroyed key is erasure (LB-08).
- LB-08 (feature 83 lines 372-374) decides none of the four options: it
  defers retention periods to counsel's matrix and keeps rights handling
  manual in release 1 (LB-08-RIGHTS-MANUAL).

## 3. Cross-tab CSRF: notes

- No registered CSRF error code exists. ADR-005 lists "403
  (CSRF/Origin/ambiguous credential)" and feature 42 lists "CSRF/Origin
  failure | intake guard | 403 generic". The BFF throws a bare
  `ForbiddenException`, which the filter answers with the status fallback
  code `FORBIDDEN` (`side-state-code.helper.ts`). The client therefore treats
  a 403 as a stale proof only when the code is `FORBIDDEN` and the proof
  re-derived from `GET /auth/web-session/status` differs from the one sent.
- Finding: in cookie mode the shared client never records
  `__replayBinding` (its request interceptor returns before the capture), so
  every non-safe cookie request reconciles instead of being resent, for both
  the 401 and the CSRF trigger, even with an `AFTER_REFRESH` policy. This
  fails closed. Recording the binding for cookie requests is a feature 56
  decision.
- Portal: only `apps/portal/src/lib/api/backend-api-client.ts` changed (one
  `rederiveCsrfToken` adapter). No `apps/portal/src/lib/web-session/*` file was
  touched.

## 4. Recovery revocation: what the specs require

- Feature 42 FR-016: "Password reset or change, account or tenant
  suspension, role removal and recovery MUST revoke or fence the applicable
  provider and BFF sessions at the configured scope".
- AC BP-BLUEPRINT-0124-R01-AC-001: "subsequent protected actions on web and
  native observe the configured revocation scope".
- Feature 05 edge cases: "the winner gets one coherent session rotation and
  all other sessions end".

Recovery now also runs `revokeAllUserSessions(prisma, userId)`. That is the
identity-wide cutoff: a password is an identity credential, and
`isSessionRevoked` applies the cutoff to older bearer tokens in every
tenant.

No controller or DTO changed, so `backend/openapi.json` does not need
regeneration.
