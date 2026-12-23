# b86 cloud verifier: wiring wave a2, round 2

> CLOUD FORM (CTO, 20261222). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/b86-wave-a2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `1739dcc14cd25415a808098dad0370e7e531130a`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-wave-a2-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-wave-a2-r2-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier of permission and tenant-scope code. You wrote none of this work. Try to prove it
wrong. The builder's claims are claims until you have tested them. The builder's own verdict is PARTIAL (wired, everything
disabled). You change no product file; a file mutated in place for a proof is restored exactly, one mutant at a time, and
`git status --porcelain` shows only your report before you commit.

## What to read

- The builder's brief: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-wave-a2-r2/wire-wave-a2-r2-1222.md`. Its `<MAC>/` paths and Mac tools do not exist for you.
- On your base: `docs/evidence/b86-wave-a2-r2-report.json`, `docs/evidence/b86-wave-a2-owner-list.json`, `docs/evidence/b86-wave-a2-criteria-map.json`.
- The change under review: `git diff 7a0113f30a..1739dcc14c`; list the wave's own commits with `git log --oneline --no-merges --first-parent 7a0113f30a..1739dcc14c`.

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The six criteria AC1 to AC6 of the report's `spec_map`: each test fails without its change (break it, watch it fail,
   restore) and passes with it.
2. The builder's own review points, EACH judged as blocking or follow-up under the rule below:
   - the G3.3 scope census finds no route-level decider for 11 school routes (3 subject, 4 programme, 4 participation):
     is EACH of those routes actually scoped to the caller's school on the server? Answer route by route, with the file and line;
   - eight round-1 DTO fields accept a school or tenant selector from the caller (dto-invariants FR-004): is ANY of them
     trusted? Answer field by field;
   - `participation_indicator_values.definition_id` accepts another school's definition.
3. The approver ports `privacy.legal_hold` and `academic.subject_catalogue` refuse until the family list lands: confirm
   they refuse and never admit.
4. Every catalogue entry of the wave is disabled and answers `NOT_ADMITTED`.

NOT findings (they are the joiner's): stale generated files, census pins and allowlist registrations.

Run only the tests that cover these points, one file per command, `--maxWorkers=2`. No Docker, no staging, no hosted
service: list what needs them under `not_done`.

## What blocks, and what does not (supervisor, binding)

A finding blocks ONLY if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions.
Everything else goes under `follow_ups` (file, line, what, severity) and does NOT change the verdict: it is fixed on dev later.

- ACCEPT: every point of the fixed list passes (review points: judged, none of a blocking kind) and there is no new
  blocking finding.
- FIX: a point of the fixed list fails, or there is a blocking finding (say which of the three kinds).

## Verdict

Commit `docs/evidence/cloud-verify-wave-a2-r2-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "1739dcc14cd25415a808098dad0370e7e531130a",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
