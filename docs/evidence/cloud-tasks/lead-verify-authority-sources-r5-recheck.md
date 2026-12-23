# b86 cloud re-check: staff permission sources, finding N2 and what was fixed with it

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/auth-authority-sources-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `b8e30437f09694cf39fb0c17d5a430098de924e1`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-authority-sources-r5-recheck-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-authority-sources-r5-recheck-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of sign-in and permission code. You wrote none of this work. Change no product
file; a file mutated in place for a proof is restored exactly, and `git status --porcelain` shows only your report.

The earlier verdict: `origin/feature/cloud-verify-authority-sources-r4-20261222`,
`docs/evidence/cloud-verify-authority-sources-r4-report.json`. This is a LIMITED re-check (repeat-round rule): only the list
below, plus the piece's own changed tests.

## The fixed list, each with its own line in `criteria`

1. Finding N2, nobody appoints themselves, in `university-research-examiner.service` and
   `university-research-supervisor.service` (commit `9002092381`): refused for the caller's own staff id, with a test that
   fails when the check is removed.
2. A second hole the builder found and fixed there: a supervisor's staff id written in capitals passed "the supervisor cannot
   be the examiner" and was stored as examiner. Confirm it is closed in EVERY letter case (upper, lower, mixed) on every
   path, and look for the same class (ids compared as text) in the neighbouring checks of both services and their callers.
3. One changed assertion to judge: `authority-source.capabilities.spec.ts:139` now pins the first-school grant list by a
   hash of the module's exports and grant functions instead of the source bytes (commit `3815fde744`). Say whether the pin is
   at least as strong: add ONE extra grant and it must fail; try the other ways a grant can be added (a new export, a
   conditional branch inside a grant function, a value imported from another file) and say which of them it misses that the
   byte pin caught.
4. The cast removal (`692b6ae42c`) changed no behaviour.
5. The changed spec files pass, and the ratchets behind gates [36], [43], [44] of `scripts/ci-local-gates.sh`; each
   command's last line.

A finding blocks only if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or permissions;
the rest go under `follow_ups`.

## Verdict

Commit the report with `verdict` (ACCEPT or FIX), `head`, `criteria` (command and last line), `findings` (only what makes it
FIX), `follow_ups`, `not_done`. Your final message starts with the verdict line.
