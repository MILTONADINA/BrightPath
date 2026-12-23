# b86 cloud verifier: backup-tenant-guard

> CLOUD FORM (CTO, 20261222, in the form cloud-intake.py writes). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/backup-restore-tenant-guard-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `00ed65235854307dc6e26fc44a64b5a664eee7b1`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-backup-tenant-guard-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-backup-tenant-guard-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier of tenant-scope code. You wrote none of this work. Try to prove it wrong. The builder's claims are
claims until you have tested them. Your verdict decides whether it goes on, so an unproven point is not an ACCEPT.
You change no product file. A file mutated in place for a proof is restored exactly, one mutant at a time; check with
`git status --porcelain` before committing that your report is the only change.

## What to read

- The builder's brief (its acceptance criteria and its Lane): `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-backup-tenant-guard/fix-backup-restore-tenant-guard-1222.md`. Its `<MAC>/` paths and Mac tools do not exist for you.
- The builder's report on your base: `docs/evidence/backup-tenant-guard-report.json`. Read `not_done`, `existing_specs_edited` and `cross-tenant restore.decision_to_confirm` first.
- The change under review: `git diff 584e3b74ee..00ed652358` (the code is at `e970576e47`).

## Two points you must judge, each with its own line in `criteria`

1. The builder left one case open: a backup payload with NO `tenantId` field at all is still accepted at service level (HTTP refuses it through
   the DTO). CTO decision: it must be refused there too, because a backup that carries no tenant identity cannot be shown to belong to the caller.
   Test whether the case is reachable by any caller of the service. If you confirm that it is, record it as a finding to repair (severity
   medium or higher; the repair is one line plus the two tests that assumed it), and the verdict is then not ACCEPT.
2. The `@IsUUID` change altered three fixture values in two existing specs (`backend/src/backup/dto/restore-backup.dto.spec.ts`, two lines;
   `backend/src/backup/backup-restore-hardening.FR-003.spec.ts`, one line). Confirm that no assertion changed; quote each changed line.

## Check, each PASS or FAIL with its proof

1. Every acceptance criterion of the builder's brief: its test fails without the change (break it, watch it fail,
   restore) and passes with it. A test that passes without the change, or does not load, proves nothing.
2. Every query carries an explicit tenant predicate, and the school or resource predicate where one applies: the backend
   bypasses row security. Remove one predicate and show a test fails.
3. A role name never grants anything.
4. An unbound or erroring source refuses; it never admits, and a failed read is never shown as empty or zero.
5. Nobody acts on themselves, compared on canonical ids taken from the database, not on caller-supplied strings.
6. Refusals carry stable codes and no protected identifier.
7. No cast, no suppression, no skipped or weakened test, no lowered baseline, floor or count.
8. Nothing is admitted or enabled; no release profile, capability, role or feature flag changed.
9. Migrations are additive, with row security on every new table, and no stored row is moved or rewritten.
10. Every changed file is inside the builder's Lane.

Run only the tests that cover the change, one file per command, `--maxWorkers=2`. No Docker, no staging, no hosted
service: list what needs them under `not_done`.

## Verdict

Commit `docs/evidence/cloud-verify-backup-tenant-guard-report.json`:

```json
{
  "verdict": "ACCEPT or FIX or REJECT",
  "head": "00ed65235854307dc6e26fc44a64b5a664eee7b1",
  "findings": [
    { "file": "", "line": 0, "clause": "", "severity": "critical|high|medium|low", "command": "", "last_line": "", "what": "" }
  ],
  "criteria": [],
  "not_done": []
}
```

Exactly ONE verdict. ACCEPT: every criterion proven and no finding above low. FIX: defects that a further round can
repair. REJECT: the approach is wrong, or the work widens authority or breaks tenant isolation. Your final message starts
with that verdict line.
