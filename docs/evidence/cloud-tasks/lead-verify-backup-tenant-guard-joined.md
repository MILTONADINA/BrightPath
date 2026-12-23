# b86 cloud re-check: backup restore tenant guard, the joined head (pull request 932)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-backup-tenant-guard-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `b99369adec5abd31add5203d068cd077a4be08b9`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-backup-tenant-guard-joined-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-backup-tenant-guard-joined-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant-boundary code. You wrote none of this work. Change no product file;
`git status --porcelain` shows only your report.

## What you judge, and what you do not

The branch is stacked on pull request 931's head, so its diff against `origin/dev` shows 931's files too. Judge ONLY the
backup guard piece: the commits of `origin/feature/cloud-backup-tenant-guard-fix2-20261222` and the joiner's commit
`b99369adec`. Say how you separated them.

## The fixed list, each with its own line in `criteria`

1. Finding F6 is closed: the wording of INV-TENANCY-012 now states the service-level refusal and cites its test
   (`backup-tenant-refusal.INV-TENANCY-012.spec.ts`), and `node scripts/check-spec-traceability.mjs` passes.
2. A regression run of the piece's own tests (those its reports name), one file per command, `--maxWorkers=2`.
3. The ratchets [36], [43] and [44] of `scripts/ci-local-gates.sh`; list each section's last line.

A new finding blocks only if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or
permissions; every other one goes under `follow_ups`.

## Verdict

Commit `docs/evidence/cloud-verify-backup-tenant-guard-joined-report.json` with `verdict` (ACCEPT or FIX), `head`
(`b99369adec5abd31add5203d068cd077a4be08b9`), `criteria` (command and last line), `findings` (only what makes it FIX),
`follow_ups`, `not_done`. Your final message starts with the verdict line.
