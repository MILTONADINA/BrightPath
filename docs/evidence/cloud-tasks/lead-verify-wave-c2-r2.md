# b86 cloud verifier: wave-c2-r2

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/b86-wave-c2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `69c8b4b4124b9e069e1e2b583e5e075f44fce37e`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-wave-c2-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-wave-c2-r2-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier. You wrote none of this work. Try to prove it wrong. You change no product file;
a file mutated in place for a proof is restored exactly, one mutant at a time, and `git status --porcelain` shows only your
report before you commit.

## What to read

On your base:
- `docs/evidence/b86-wave-c2-r2-report.json`
- `docs/evidence/b86-wave-c2-owner-list.json`
- `docs/evidence/b86-wave-c2-criteria-map.json`
The change under review: `git diff 7a0113f30a..69c8b4b412`.
Copied inputs (their `<MAC>/` paths and Mac tools do not exist for you):
- `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-wave-c2-r2/wire-wave-c2-r2-1222.md`
- `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-wave-c2-r2/verify-wave-c2-1222.json`

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The `spec_map` criteria of the round 2 report (code head `a309905917`): each test fails without its change and passes with it.
2. The findings of the earlier wave c2 verifier (input below): each closed, or not of a blocking kind.
3. Named-approver parity and the three writers moved to read committed: can any publish without its check?
4. Every point the report lists for review or as not proven: judge blocking or follow-up.
5. Every catalogue entry of the wave is disabled and nothing is admitted.

## Wave rulings (made once for all waves; part of the fixed list)

(i) No catalogue entry of this wave carries a requirement id that any release list admits (the hosted release root admits
    by requirement id). Known cases to check: wave d's eight duty-rule rows use `BP-BLUEPRINT-0420-001`; J063's entry
    borrows `BP-COMMS-REPORT-001`.
(ii) For every route the scope census calls undecided, the wave must NAME the real in-service decider. Confirm that the
    decider runs before any read or write and scopes tenant and school on the server. A route with no real decider is a
    BLOCKING finding.
(iii) A test changed from "refused by the operation guard, RELEASE.OPERATION.DISABLED" to "catalogue NOT_ADMITTED and
    admission guard 503" is accepted ONLY if it mounts both global guards and the real authority gate, shows refusal with no
    manifest and with a manifest that does not list the route, and shows that only a signed manifest listing it admits.
    Otherwise it is a finding.
(iv) Run the sections of `scripts/ci-local-gates.sh` that the piece's NEW files feed (read the script for them), at least section [43] for any new file under `backend/src` that creates a table. A red there that the piece causes is a finding.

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

Commit `docs/evidence/cloud-verify-wave-c2-r2-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "69c8b4b4124b9e069e1e2b583e5e075f44fce37e",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
