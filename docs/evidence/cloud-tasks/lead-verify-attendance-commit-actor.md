# b86 cloud verifier: who committed an attendance record (J045, backend)

Base branch: chore/cloud-base-verify-attendance-commit-actor-20261222. `git rev-parse HEAD` must print `d4f9fa5898bedd03212b379636b935628a94a10a`; otherwise stop and report.
Deliver by pushing ONE new branch named feature/cloud-verify-attendance-commit-actor-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read `docs/evidence/cloud-tasks/b86-cloud-RULES.md` first (on branch `chore/b86-cloud-briefs-20261222`). This brief decides base, branch and delivery.

## Your role

You are an independent verifier of authorization and tenant-scope code. You wrote none of it. Judge this frozen commit only and try to prove the work wrong. The builder's claims are claims until you have tested them. Your verdict decides whether it merges, so an unproven point is not an ACCEPT.
The change under review is `git diff 7a0113f30a..d4f9fa5898`.

You change no existing file. A file mutated in place for a proof is restored exactly, one mutant at a time. You may add NEW test files whose names contain `.verifier.` (for example `x.verifier.spec.ts`) when a finding needs a failing test; commit them with the report.

## What to read

- Builder report: `docs/evidence/attendance-commit-actor-report.json` (read `not_done`, behaviour changes and open items first).
- Builder report: `docs/evidence/attendance-commit-actor-r2-report.json` (read `not_done`, behaviour changes and open items first).
- Builder brief (its Lane is the allowed set of files): `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-attendance-commit-actor/bld-attendance-commit-actor-1222.md`.
- Builder brief (its Lane is the allowed set of files): `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-attendance-commit-actor/bld-attendance-commit-actor-r2-1222.md`.

## Spec

SPEC: features/feature-31-record-boundaries.md (the clause the builder wrote); PLATFORM_INVARIANTS_SPEC.md INV-TENANCY-001

## Acceptance criteria (each gets PASS or FAIL with evidence: a command and its last line, or a file and line)

AC1. The name lookup can never return a person of another tenant: trace where the committer id comes from, seed two tenants (and one person with records in both, if the model allows it), remove the tenant predicate and see a test fail. Say what a caller of another school in the same tenant can learn.

AC2. No fallback to any other name source: a departed, erased or missing profile gives `display_name: null`. Plant a fallback to `public.users`, the auth record and an email, one at a time, and see a test fail for each.

AC3. Nothing new reaches logs, error messages or audit text: no name, no person id beyond what the base already logged.

AC4. The response adds exactly `committed_by { person_id, display_name }`: no email, phone or other personal field, also through the response projection and the DTO.

AC5. Who may read the committed record is unchanged by this branch: capability, assignment and school predicates of the route are at least as strict as on the base.

AC6. The two G5.4 specs changed only by adding fixtures; no assertion changed or removed.

AC7. Refusals are real: remove or invert each guard you rely on, one at a time, see a named collected test fail, restore exactly. A guard with no failing test is a finding. A mutant that does not compile or load is invalid, not killed.

AC8. List every changed file. A file outside the builder's lane, a weakened or removed assertion, a cast (`as any`, `as unknown as`, `as never` in product code), a suppression or a moved pin, baseline or floor is a finding with file and line.

AC9. At least six further things that could still be wrong, each tested by a mutation or a probe on an in-process PostgreSQL, with the result of each.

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

Commit `docs/evidence/cloud-verify-attendance-commit-actor-report.json`: `{"verdict": "ACCEPT" | "FIX" | "REJECT", "commit": "d4f9fa5898bedd03212b379636b935628a94a10a", "findings": [{"file", "line", "clause", "severity", "scenario", "command", "last_line", "repair"}], "criteria": [], "refusal_mutants": [], "doubts": [], "commands": [], "could_not_check": []}`.
ACCEPT: nothing found that must change before merge. FIX: named repairs make it mergeable. REJECT: the design is wrong. Your final message starts with that one word.
