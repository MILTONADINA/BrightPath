# b86 cloud verifier: two-person signature on the publication policy (J004)

Base branch: chore/cloud-base-verify-publication-policy-signer-20261222. `git rev-parse HEAD` must print `31520e0df6f12348982da680a9438d6170e14fbe`; otherwise stop and report.
Deliver by pushing ONE new branch named feature/cloud-verify-publication-policy-signer-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read `docs/evidence/cloud-tasks/b86-cloud-RULES.md` first (on branch `chore/b86-cloud-briefs-20261222`). This brief decides base, branch and delivery.

## Your role

You are an independent verifier of authorization and tenant-scope code. You wrote none of it. Judge this frozen commit only and try to prove the work wrong. The builder's claims are claims until you have tested them. Your verdict decides whether it merges, so an unproven point is not an ACCEPT.
The change under review is `git diff 7a0113f30a..31520e0df6`.

You change no existing file. A file mutated in place for a proof is restored exactly, one mutant at a time. You may add NEW test files whose names contain `.verifier.` (for example `x.verifier.spec.ts`) when a finding needs a failing test; commit them with the report.

## What to read

- Builder report: `docs/evidence/publication-policy-signer-report.json` (read `not_done`, behaviour changes and open items first).
- Builder brief (its Lane is the allowed set of files): `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-publication-policy-signer/bld-publication-policy-signer-1222.md`.

## Spec

SPEC: features/feature-01-academic-publication.md (the two-person rule the builder wrote); PLATFORM_INVARIANTS_SPEC.md INV-TENANCY-001

## Acceptance criteria (each gets PASS or FAIL with evidence: a command and its last line, or a file and line)

AC1. The drafter never signs: by the service, by direct SQL as `service_role` (the database CHECK), after redrafting, after another holder edits the draft, and through any other writer of the policy table.

AC2. A draft with no recorded drafter cannot be signed, by any path; signed policies that exist already keep working for their readers.

AC3. The idempotency key applies once: replay, concurrent duplicates, the same key with another body, the same key on the other operation, another tenant's key, and a failure between the intent record and the effect.

AC4. The pending-draft read is predicated on tenant and school and admits only a holder of the capability; another school, another tenant and a person without it get nothing that tells them a draft exists. Remove each predicate once.

AC5. The migration is additive, changes no stored row, keeps row security and grants no client role anything.

AC6. Every assertion changed or removed in the existing specs (the service and the controller specs were rewritten in part) still protects what it protected; a weakened one is a finding.

AC7. Refusals are real: remove or invert each guard you rely on, one at a time, see a named collected test fail, restore exactly. A guard with no failing test is a finding. A mutant that does not compile or load is invalid, not killed.

AC8. List every changed file. A file outside the builder's lane, a weakened or removed assertion, a cast (`as any`, `as unknown as`, `as never` in product code), a suppression or a moved pin, baseline or floor is a finding with file and line.

AC9. At least six further things that could still be wrong, each tested by a mutation or a probe on an in-process PostgreSQL, with the result of each.

Known and not a finding of its own: the staging seed script `deploy/selfhost/seed/e2e-principals.mjs` drafts and signs as one person with no key and will now be refused; confirm it and name the lines.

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

Commit `docs/evidence/cloud-verify-publication-policy-signer-report.json`: `{"verdict": "ACCEPT" | "FIX" | "REJECT", "commit": "31520e0df6f12348982da680a9438d6170e14fbe", "findings": [{"file", "line", "clause", "severity", "scenario", "command", "last_line", "repair"}], "criteria": [], "refusal_mutants": [], "doubts": [], "commands": [], "could_not_check": []}`.
ACCEPT: nothing found that must change before merge. FIX: named repairs make it mergeable. REJECT: the design is wrong. Your final message starts with that one word.
