# b86 cloud verifier: wiring wave b, round 2

> CLOUD FORM (CTO, 20261222). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/b86-wave-b-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `ed5f5cb0575cb7ee1f45cd063ebd544d36193d60`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-wave-b-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-wave-b-r2-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier of permission and tenant-scope code. You wrote none of this work. Try to prove it
wrong. The builder's claims are claims until you have tested them. The builder's own verdict is PARTIAL (wired; 38 entries,
none admitted). You change no product file; a file mutated in place for a proof is restored exactly, one mutant at a time,
and `git status --porcelain` shows only your report before you commit.

## What to read

- The builder's brief: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-wave-b-r2/wire-wave-b-r2-1222.md`. Its `<MAC>/` paths and Mac tools do not exist for you.
- On your base: `docs/evidence/b86-wave-b-r2-report.json`, `docs/evidence/b86-wave-b-owner-list.json`, `docs/evidence/b86-wave-b-criteria-map.json`.
- The change under review: `git diff 7a0113f30a..ed5f5cb057` (code head `384de497be`); list the wave's own commits with `git log --oneline --no-merges --first-parent 7a0113f30a..ed5f5cb057`.

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The `spec_map` criteria, each test failing without its change and passing with it: report-card delivery derives the
   school on the server and refuses a caller-named school (one school reads and writes nothing of another); the retention
   publisher and evidence collector approver bindings, asked with the writing transaction; the five refusal codes through the
   real error filter.
2. The builder's review points, EACH judged as blocking or follow-up under the rule below:
   - a named collector can now list evidence with no pipeline bound, although feature 55 FR-017 says both routes refuse with
     no binding: is anything disclosed across a school or a tenant?
   - preparing or listing delivery drafts needs exactly one school in scope;
   - 14 new tenant routes have no decider the scope census knows: is EACH scoped on the server? Answer route by route.
3. The builder's lesson that a catalogue entry can become admitted because the hosted release root admits by requirement id:
   confirm that none of the 38 ids shares a requirement id that any release list admits.
4. Do NOT judge the Feature 13 FR-003 conflict (18 security-department entries against the release build): the supervisor is
   ruling on it. State the facts you see under `follow_ups`; it does not change your verdict.

NOT findings (they are the joiner's): stale generated files, pins, counts and classifications.

Run only the tests that cover these points, one file per command, `--maxWorkers=2`. No Docker, no staging, no hosted
service: list what needs them under `not_done`.

## What blocks, and what does not (supervisor, binding)

A finding blocks ONLY if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions.
Everything else goes under `follow_ups` (file, line, what, severity) and does NOT change the verdict: it is fixed on dev later.

- ACCEPT: every point of the fixed list passes (judged points: none of a blocking kind) and there is no new blocking finding.
- FIX: a point of the fixed list fails, or there is a blocking finding (say which of the three kinds).

## Verdict

Commit `docs/evidence/cloud-verify-wave-b-r2-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "ed5f5cb0575cb7ee1f45cd063ebd544d36193d60",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
