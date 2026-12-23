# b86 cloud verifier: authority-sources-r4

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/auth-authority-sources-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `471aea9ca7ff1e6845b576b7368f27e238ca66dc`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-authority-sources-r4-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-authority-sources-r4-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier. You wrote none of this work. Try to prove it wrong. You change no product file;
a file mutated in place for a proof is restored exactly, one mutant at a time, and `git status --porcelain` shows only your
report before you commit.

## What to read

On your base:
- `docs/evidence/auth-authority-sources-r4-report.json`
- `docs/evidence/auth-authority-sources-criteria-map.json`
The change under review: `git diff 6224309197..471aea9ca7`.
Copied inputs (their `<MAC>/` paths and Mac tools do not exist for you):
- `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-authority-sources-r4/bld-auth-authority-sources-r4-1222.md`
- `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-authority-sources-r4/verify-authority-r3-1222.json`

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. This is a RE-CHECK of the listed findings ONLY: F1 to F8 and N1 to N4 of the round 3 verifier (input below). One line in `criteria` for each of the twelve: closed or open, with the command and its last line, and its test fails when the repair is removed.
2. The regression run of the piece's own tests (those its reports name).
3. G1 to G3 of that report are not part of this list: give their state under `follow_ups` if you see it.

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

Commit `docs/evidence/cloud-verify-authority-sources-r4-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "471aea9ca7ff1e6845b576b7368f27e238ca66dc",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
