# b86 cloud verifier: enrolment-read-helper-s1-r2

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/enrolment-read-helper-s1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `5be6aefcd2c9e73f3402c7356f7143e1fe6ee89d`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-enrolment-read-helper-s1-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-enrolment-read-helper-s1-r2-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier. You wrote none of this work. Try to prove it wrong. You change no product file;
a file mutated in place for a proof is restored exactly, one mutant at a time, and `git status --porcelain` shows only your
report before you commit.

## What to read

On your base:
- `docs/evidence/enrolment-read-helper-s1-report.json`
The change under review: `git diff 7a0113f30a..5be6aefcd2`.
Copied inputs (their `<MAC>/` paths and Mac tools do not exist for you):
- `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-enrolment-read-helper-s1-r2/bld-enrolment-read-helper-s1-1222.md`
- `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-enrolment-read-helper-s1-r2/verify-enrolment-read-helper-s1-1222.md`

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The `spec_map` criteria of the report: each test fails without its change and passes with it.
2. The fee runs first (money): no learner is charged twice, missed, or charged across a school or tenant; a learner with no membership still reads the old row; no stored row is moved or rewritten.
3. The points the earlier verifier brief (input below) asks for, on this head.
4. Run the sections of `scripts/ci-local-gates.sh` that the piece's NEW files feed (read the script for them), at least section [43] for any new file under `backend/src` that creates a table. A red there that the piece causes is a finding.

NOT findings (they are the joiner's): stale generated files, census pins, counts and classifications.
Run only the tests that cover these points, one file per command, `--maxWorkers=2`. No Docker, no staging, no hosted
service: list what needs them under `not_done`.

## What blocks, and what does not (supervisor, binding)

A finding blocks ONLY if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions
(or where the list above says it is blocking). Everything else goes under `follow_ups` (file, line, what, severity) and does
NOT change the verdict: it is fixed on dev later.

- ACCEPT: every point of the fixed list passes and there is no new blocking finding.
- FIX: a point of the fixed list fails, or there is a blocking finding (say which kind).

## Verdict

Commit `docs/evidence/cloud-verify-enrolment-read-helper-s1-r2-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "5be6aefcd2c9e73f3402c7356f7143e1fe6ee89d",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
