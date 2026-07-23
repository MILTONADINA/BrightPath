---
name: ci-health
description: Check whether GitHub Actions is actually able to run BEFORE pushing or claiming CI-green — detects the recurring quota-exhaustion blocker (jobs startup-fail in ~5s with 0 steps) and distinguishes it from real failures. Use before any push that expects CI, when a run "fails" suspiciously fast, or when deciding whether a red check is code or billing.
---

# ci-health — is CI able to run right now?

GitHub Actions quota exhaustion is a RECURRING external blocker here
(2026-04-18, 2026-06-03, 2026-06-13 …). Its signature is distinctive and must
never be misread as a code failure — nor a code failure excused as quota.

## The check

```bash
gh run list --limit 10 --json name,conclusion,status,createdAt,updatedAt,displayTitle \
  --jq '.[] | [.createdAt, .conclusion // .status, .name, .displayTitle] | @tsv'
```

Read the signature:
- **Quota-exhausted**: `startup_failure` conclusions, runs completing in
  seconds with 0 steps, EVERY workflow affected regardless of content.
  Verify duration: `gh run view <id> --json jobs --jq '.jobs[] | [.name, .conclusion, .startedAt, .completedAt] | @tsv'`
  — startup failures show no jobs or 0-step jobs.
- **Real failure**: specific jobs fail with steps executed and logs
  (`gh run view <id> --log-failed | tail -50`).
- **Healthy**: recent `success` conclusions with normal durations.

## Decision table

| Signature | Action |
|---|---|
| Quota-exhausted | Do NOT burn pushes expecting green. Keep committing locally per [[feedback_push_only_when_loop_done]]; verification authority = the local /docker-verify battery. Tell Milton CI is billing-blocked (his action). |
| Real failure | It's code — pull `--log-failed`, fix, re-verify locally, push the fix. Never park a real failure as "quota". |
| Healthy | Proceed; after pushing, confirm the new run starts (status `queued`/`in_progress`) before claiming CI will validate. |

## Rule

"CI green" may only ever be claimed from an actual `conclusion: success` on
the pushed SHA — never from local green + assumed CI, and never while the
quota signature is present.
