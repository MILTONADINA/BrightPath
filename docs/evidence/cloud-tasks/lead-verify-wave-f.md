# b86 cloud verifier: wave-f

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/b86-wave-f-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `bc99b1d90c884e9cab7771653e154f7c08e761d1`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-wave-f-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-wave-f-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier. You wrote none of this work. Try to prove it wrong. You change no product file;
a file mutated in place for a proof is restored exactly, one mutant at a time, and `git status --porcelain` shows only your
report before you commit.

## What to read

On your base:
- `docs/evidence/b86-wave-f-report.json`
- `docs/evidence/b86-wave-f-owner-list.json`
- `docs/evidence/b86-wave-f-criteria-map.json`
The change under review: `git diff 7a0113f30a..bc99b1d90c`.
Copied inputs (their `<MAC>/` paths and Mac tools do not exist for you):
- `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-wave-f/wire-wave-f-1222.md`

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The `spec_map` criteria of the report: each test fails without its change and passes with it.
2. The NEW reads of published records on the LIVE finance callback path (`GOVERNED_CALLBACK_ROUTES`) and the KCSE analytics path (`GOVERNED_KCSE_ROWS`): for each read, the tenant and school predicates on the server, what happens when nothing is published or the read fails (never a wrong amount, grade or admission), and whether a callback that worked before can now be refused or settle differently.
3. Every point the report lists for review or as not proven: judge blocking or follow-up.
4. Every catalogue entry of the wave is disabled and nothing is admitted.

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

Commit `docs/evidence/cloud-verify-wave-f-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "bc99b1d90c884e9cab7771653e154f7c08e761d1",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
