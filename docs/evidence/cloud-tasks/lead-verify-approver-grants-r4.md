# b86 cloud verifier: approver grants round 4

> CLOUD FORM (CTO, 20261222). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/approver-grants-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `fe42af5a16b8e4a909504cc7c159221f2a8c93b4`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-approver-grants-r4-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-approver-grants-r4-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier of permission and tenant-scope code. You wrote none of this work. Try to prove it
wrong. The builder's claims are claims until you have tested them. Every wiring wave depends on this piece. You change no
product file; a file mutated in place for a proof is restored exactly, one mutant at a time, and `git status --porcelain`
shows only your report before you commit.

## What to read

- The builder's brief: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-approver-grants-r4/bld-approver-grants-r4-1222.md`. Its `<MAC>/` paths and Mac tools do not exist for you.
- On your base: `docs/evidence/approver-grants-r4-report.json` and `docs/evidence/approver-grants-r4-20261222.md`.
- The round under review: `git diff 97bfc55314..fe42af5a16` (the family list is commit `3c5674113d`).
- The wave d findings: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-approver-grants-r4/verify-wave-d-1222.json`.
- The wave c2 findings: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-approver-grants-r4/verify-wave-c2-1222.json`.
- The verifier of rounds 1 to 3: `git fetch origin feature/cloud-verify-approver-grants-20261222`, then
  `git show origin/feature/cloud-verify-approver-grants-20261222:docs/evidence/cloud-verify-approver-grants-report.json`.

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The round's own criteria in the report's `spec_map`: families on the closed list, each surviving the real issuing
   write; an unknown family refused before any read; exit and erasure END a nomination by appending, never update; revoke
   or narrow aimed at a nomination id is a stable refusal; the census spec; the three HTTP routes (nobody names
   themselves, one school and one family, append-only with withdrawal, validated, paginated, idempotent, refused in a
   release runtime until catalogued); the check inside the caller's transaction; tenant and school isolation.
2. Finding F1 of the wave d verifier: a published duty rule must stop a nomination it forbids. The builder says it now
   reads the grant store's duty rules and that published-rule tables are not on this branch: judge what is proven here.
3. Findings F1 and F2 of the wave c2 verifier: a person holding a nomination can be exited or erased; the "invite and
   name" prompt survives the production error filter.
4. The builder's own UNCONFIRMED note: whether a browser session's step-up leaves a re-authentication proof on the
   nomination routes.
5. Every finding of the rounds 1 to 3 verifier report named above, checked against THIS head: closed or still open.

A test counts only when it fails without the change and passes with it. Run only the tests that cover these points, one
file per command, `--maxWorkers=2`. No Docker, no staging, no hosted service: list what needs them under `not_done`.

## What blocks, and what does not (supervisor, binding)

A new finding, or a still-open finding of rounds 1 to 3, blocks ONLY if it lets money be wrong, crosses a tenant boundary,
or bypasses sign-in or permissions. This piece IS permission code, so a real bypass blocks. Everything else goes under
`follow_ups` (file, line, what, severity) and does NOT change the verdict: it is fixed on dev later. The known out-of-lane
items the report lists (mounting, catalogue, elevation purpose routes, generated files) are not findings while every route
stays refused.

- ACCEPT: every point of the fixed list passes (rounds 1 to 3 findings: closed, or not of a blocking kind) and there is no
  new blocking finding.
- FIX: a point of the fixed list fails, or there is a new blocking finding (say which of the three kinds).

## Verdict

Commit `docs/evidence/cloud-verify-approver-grants-r4-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "fe42af5a16b8e4a909504cc7c159221f2a8c93b4",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
