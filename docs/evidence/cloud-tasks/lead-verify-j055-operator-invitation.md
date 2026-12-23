# b86 cloud verifier: j055-operator-invitation

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/j055-operator-invitation-admission-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `729b0a870de9b96614dfaaf74f4b9935bf411a6f`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-j055-operator-invitation-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-j055-operator-invitation-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated.

## Your role

You are an independent, READ-ONLY verifier. You wrote none of this work. Try to prove it wrong. You change no product file;
a file mutated in place for a proof is restored exactly, one mutant at a time, and `git status --porcelain` shows only your
report before you commit.

## What to read

On your base:
- `docs/evidence/j055-operator-invitation-report.json`
The change under review: `git diff c05f2d0dec..729b0a870d`.
Copied inputs (their `<MAC>/` paths and Mac tools do not exist for you):
- (no copied input)

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The `spec_map` criteria of the report: each test fails without its change and passes with it.
2. Commit `1dc482f3f8` changed the ROOT guard `apps/portal/src/components/ProtectedRoute.tsx`. Check it closely: for every kind of user (no grant, school roles, grant-only operator, labelled platform admin, tenant missing), what could be reached before and can be reached now. A new way past sign-in, setup or a permission is blocking.
3. A grant-only operator now reaching `/admin/role-grants` and `/admin/audit-search`: does the SERVER refuse every request those pages make for that user? Answer operation by operation, with the guard or predicate that refuses.
4. The operator invitation route and the school route share one requirement id (`BP-INVITATION-ISSUE-001`): can admitting the school requirement admit the operator route to someone who must not have it?
5. No catalogue entry, manifest, gate, workflow or baseline is changed.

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

Commit `docs/evidence/cloud-verify-j055-operator-invitation-report.json`:

```json
{
  "verdict": "ACCEPT or FIX",
  "head": "729b0a870de9b96614dfaaf74f4b9935bf411a6f",
  "criteria": [ { "point": "1", "result": "PASS|FAIL", "command": "", "last_line": "" } ],
  "findings": [ { "kind": "not-fixed|money|tenant|sign-in-or-permission", "file": "", "line": 0, "severity": "", "what": "" } ],
  "follow_ups": [ { "file": "", "line": 0, "severity": "", "what": "" } ],
  "not_done": []
}
```

`findings` holds only what makes the verdict FIX. Exactly ONE verdict; your final message starts with that verdict line.
