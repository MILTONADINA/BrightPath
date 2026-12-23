# b86 cloud verifier: school-named approver grants, rounds 1 to 3

Base branch: chore/cloud-base-verify-approver-grants-20261222. `git rev-parse HEAD` must print `97bfc5531437f353797a8cf68df059e259dc013b`; otherwise stop and report.
Deliver by pushing ONE new branch named feature/cloud-verify-approver-grants-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read `docs/evidence/cloud-tasks/b86-cloud-RULES.md` first (on branch `chore/b86-cloud-briefs-20261222`). This brief decides base, branch and delivery.

## Your role

You are an independent verifier of authorization and tenant-scope code. You wrote none of it. Judge this frozen commit only and try to prove the work wrong. The builder's claims are claims until you have tested them. Your verdict decides whether it merges, so an unproven point is not an ACCEPT.
The change under review is `git diff 6260fbb9dd..97bfc55314`.

You change no existing file. A file mutated in place for a proof is restored exactly, one mutant at a time. You may add NEW test files whose names contain `.verifier.` (for example `x.verifier.spec.ts`) when a finding needs a failing test; commit them with the report.

## What to read

- Builder report: `docs/evidence/approver-grants-r2-report.json` (read `not_done`, behaviour changes and open items first).
- Builder report: `docs/evidence/approver-grants-r3-report.json` (read `not_done`, behaviour changes and open items first).
- Builder brief (its Lane is the allowed set of files): `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-approver-grants/bld-approver-grants-r2-1222.md`.
- Builder brief (its Lane is the allowed set of files): `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-approver-grants/bld-approver-grants-r3-1222.md`.
- Builder brief (its Lane is the allowed set of files): `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-approver-grants/bld-approver-grants-1222.md`.

## Spec

SPEC: features/feature-30-principal-capabilities.md: BP-GRANT-ISSUE-001, BP-GRANT-REVOKE-001, BP-GRANT-NARROW-001 and FR-019 to FR-028

## Acceptance criteria (each gets PASS or FAIL with evidence: a command and its last line, or a file and line)

AC1. Nobody names or approves themselves: by direct call, by a second account of the same person if the model allows one, by re-naming after withdrawal, and by naming through a delegate. Check the database as well as the service.

AC2. A nomination in one school or tenant never admits in another: remove each tenant and school predicate once and see a test fail.

AC3. The history is append-only: UPDATE, DELETE and TRUNCATE are refused for every role the application uses; a withdrawal, an exit and an erasure are new rows; a withdrawn, expired or future-dated grant never admits.

AC4. An unbound, missing or erroring source refuses: the default binding, a thrown read, a timeout, an unknown family, an empty result and an undefined school or tenant.

AC5. Time: the evaluation time is taken from the database clock after the school grant lock; a revocation committed while the check waits counts; a consumer cannot pass its own time in a release runtime. State what still races when no transaction is supplied.

AC6. Who may issue a nomination is checked on the server; a platform operator or administrator gets no approval power merely by role.

AC7. Refusals are real: remove or invert each guard you rely on, one at a time, see a named collected test fail, restore exactly. A guard with no failing test is a finding. A mutant that does not compile or load is invalid, not killed.

AC8. List every changed file. A file outside the builder's lane, a weakened or removed assertion, a cast (`as any`, `as unknown as`, `as never` in product code), a suppression or a moved pin, baseline or floor is a finding with file and line.

AC9. At least six further things that could still be wrong, each tested by a mutation or a probe on an in-process PostgreSQL, with the result of each.

Judge 97bfc55314 only: a newer round is being written elsewhere and is not yours. `docs/evidence/approver-grants-persistence.test.mjs` and `approver-grants-lock-race.test.mjs` are the builder's probes; run what runs without Docker.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter backend exec jest <one spec path under src/> --maxWorkers=2
pnpm --filter backend exec jest -c jest.repo-contract.config.js <one repo-contract path> --maxWorkers=2
```

One file per command. A red in a file the change does not touch that is also red at the scope base is listed as inherited, with both proofs.

## Must not

- No Docker, no hosted service, no `.env` file, no secret printed. A real-PostgreSQL regression or staging proof is "not done in the cloud", listed under `could_not_check`.
- No product, pin, baseline, generated, script, workflow or inventory file is changed; nothing is admitted or enabled.

## Report

Commit `docs/evidence/cloud-verify-approver-grants-report.json`: `{"verdict": "ACCEPT" | "FIX" | "REJECT", "commit": "97bfc5531437f353797a8cf68df059e259dc013b", "findings": [{"file", "line", "clause", "severity", "scenario", "command", "last_line", "repair"}], "criteria": [], "refusal_mutants": [], "doubts": [], "commands": [], "could_not_check": []}`.
ACCEPT: nothing found that must change before merge. FIX: named repairs make it mergeable. REJECT: the design is wrong. Your final message starts with that one word.
