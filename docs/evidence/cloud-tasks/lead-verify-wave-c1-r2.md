# b86 cloud verifier: wiring wave c1, round 2

> CLOUD FORM (CTO, 20261222). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/b86-wave-c1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `e20de5678e28b8e7341e5c712ec0aff9f8c26309`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-wave-c1-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-wave-c1-r2-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier of permission and tenant-scope code. You wrote none of this work. Try to prove it
wrong. The builder's claims are claims until you have tested them. You change no product file; a file mutated in place for a
proof is restored exactly, one mutant at a time, and `git status --porcelain` shows only your report before you commit.

## What to read

- The builder's brief: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-wave-c1-r2/wire-wave-c1-r2-1222.md`. Its `<MAC>/` paths and Mac tools do not exist for you.
- On your base: `docs/evidence/b86-wave-c1-r2-report.json`, `docs/evidence/b86-wave-c1-owner-list.json`, `docs/evidence/b86-wave-c1-criteria-map.json`.
- The change under review: `git diff 7a0113f30a..e20de5678e`; list the wave's own commits with `git log --oneline --no-merges --first-parent 7a0113f30a..e20de5678e`.

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The `spec_map` criteria, each test failing without its change and passing with it: the school id appears only on the four
   invite-and-name refusal codes; eight approver families bound and asked with the writing transaction (a cost approval must
   refuse, not resolve); no port types the family as a plain string.
2. The four deny-all `CREATE POLICY` statements in the TVET migrations `20261222211000` and `20261223201000`: confirm they
   deny all, that row security is enabled on those four tables, and that neither migration is on dev
   (`git fetch origin dev`, then look on `origin/dev`).
3. Judge each as blocking or follow-up under the rule below:
   - the approver guard uses two connections and an exclusive school lock, so with a small pool concurrent publications could
     starve the inner write: can that leave a record PUBLISHED WITHOUT its approver check, or does it only fail closed?
   - the TVET family mapping is marked UNCONFIRMED: state the facts.
4. All 16 catalogue entries are disabled and no release list admits their requirement ids.

NOT findings (they are the joiner's): stale generated files, pins and counts.

Run only the tests that cover these points, one file per command, `--maxWorkers=2`. No Docker, no staging, no hosted
service: list what needs them under `not_done`.

## What blocks, and what does not (supervisor, binding)

A finding blocks ONLY if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions.
Everything else goes under `follow_ups` (file, line, what, severity) and does NOT change the verdict: it is fixed on dev later.

- ACCEPT: every point of the fixed list passes (judged points: none of a blocking kind) and there is no new blocking finding.
- FIX: a point of the fixed list fails, or there is a blocking finding (say which of the three kinds).

## Verdict

Commit `docs/evidence/cloud-verify-wave-c1-r2-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "e20de5678e28b8e7341e5c712ec0aff9f8c26309",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
