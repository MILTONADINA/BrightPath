# b86 cloud verifier: j063-comm-capabilities

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/j063-comm-capability-projection-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `65c83bb07c44ca3fa158ca83037c98a239f9308e`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-j063-comm-capabilities-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-j063-comm-capabilities-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier. You wrote none of this work. Try to prove it wrong. You change no product file;
a file mutated in place for a proof is restored exactly, one mutant at a time, and `git status --porcelain` shows only your
report before you commit.

## What to read

On your base:
- `docs/evidence/j063-comm-capability-projection-report.json`
The change under review: `git diff c05f2d0dec..65c83bb07c`.
Copied inputs (their `<MAC>/` paths and Mac tools do not exist for you):
- (no copied input)

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The `spec_map` criteria of the report: each test fails without its change and passes with it.
2. `GET /communication/capabilities` never claims a capability that the operation itself would refuse (it may under-claim): tenant and school checked on the server, a failed grant read is never shown as granted.
3. Each entry of the report's `design_choices_for_the_verifier`: judge blocking or follow-up.
4. The new catalogue entry borrows `BP-COMMS-REPORT-001`: does any release list admit that requirement id, so that the route would be admitted by it? If so that is a blocking finding.
5. Run the sections of `scripts/ci-local-gates.sh` that the piece's NEW files feed (read the script for them), at least section [43] for any new file under `backend/src` that creates a table. A red there that the piece causes is a finding.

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

Commit `docs/evidence/cloud-verify-j063-comm-capabilities-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "65c83bb07c44ca3fa158ca83037c98a239f9308e",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
