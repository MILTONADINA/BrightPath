# b86 cloud verifier: wiring wave a1, round 2

> CLOUD FORM (CTO, 20261222). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/b86-wave-a1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `91eab7a860e1284192cd2edc0165b6fd45eda926`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-wave-a1-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-wave-a1-r2-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier of permission and tenant-scope code. You wrote none of this work. Try to prove it
wrong. The builder's claims are claims until you have tested them. The builder's own verdict is PARTIAL (wired, 14 entries
catalogued and admitted by nothing). You change no product file; a file mutated in place for a proof is restored exactly,
one mutant at a time, and `git status --porcelain` shows only your report before you commit.

## What to read

- The builder's brief: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-wave-a1-r2/wire-wave-a1-r2-1222.md`. Its `<MAC>/` paths and Mac tools do not exist for you.
- On your base: `docs/evidence/b86-wave-a1-r2-report.json`, `docs/evidence/b86-wave-a1-owner-list.json`, `docs/evidence/b86-wave-a1-criteria-map.json`.
- The change under review: `git diff 7a0113f30a..91eab7a860`; list the wave's own commits with `git log --oneline --no-merges --first-parent 7a0113f30a..91eab7a860`.

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The round's `spec_map` criteria, each test failing without its change and passing with it: the refusal prompt through
   the production error filter; the governed readers of conversations and class audiences, EACH tenant, school, ended and
   effective-from predicate (remove one, watch a test fail); the approver recheck inside the write.
2. Judge each as blocking or follow-up under the rule below:
   - `SchoolRecordPublishDto.school_id` and `SchoolRecordListQueryDto.school_id` are taken from the caller. Is the school
     proven on the server against the caller (drafting port and active staff of that leaf; named approver at that leaf)
     BEFORE any read or write? If yes, they are declared selectors and the joiner adds the two declarations: say so in
     `follow_ups`. If no, it is a tenant-boundary finding.
   - Ten writes have no named route-level decider in the scope census: is EACH scoped on the server? Answer write by write,
     with the file and line.
3. The builder notes that a production census answers ADMITTED for a wave operation under a synthetic all-enabled test
   profile: confirm that no real profile or manifest admits any of the 14, and that the release runtime answers not admitted.
4. Nothing else is enabled.

NOT findings (they are the joiner's): stale generated files, pins, counts and classifications.

Run only the tests that cover these points, one file per command, `--maxWorkers=2`. No Docker, no staging, no hosted
service: list what needs them under `not_done`.

## What blocks, and what does not (supervisor, binding)

A finding blocks ONLY if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions.
Everything else goes under `follow_ups` (file, line, what, severity) and does NOT change the verdict: it is fixed on dev later.

- ACCEPT: every point of the fixed list passes (judged points: none of a blocking kind) and there is no new blocking finding.
- FIX: a point of the fixed list fails, or there is a blocking finding (say which of the three kinds).

## Verdict

Commit `docs/evidence/cloud-verify-wave-a1-r2-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "91eab7a860e1284192cd2edc0165b6fd45eda926",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
