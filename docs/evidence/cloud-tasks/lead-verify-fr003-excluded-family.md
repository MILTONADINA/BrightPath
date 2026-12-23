# b86 cloud verification (PRIORITY): the FR-003 excluded-family piece, release-control code

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-fr003-excluded-family-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `fb84393718860a675440eedcaffc51091e2b2284`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-fr003-excluded-family-joined-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-fr003-excluded-family-joined-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of release-control code. You wrote none of this work: try to prove it wrong.
Change no product file, test or check; a file mutated in place for a proof is restored exactly, and `git status
--porcelain` shows only your report. This is a first verification (dev `08ccbd0afd` is merged into the head). Builder
report: `docs/evidence/fr003-excluded-family-clause-report.json`. Two waves merge behind this piece.

## The fixed list, each with its own line in `criteria`

1. The amended clause FR-003 in `features/feature-13-department-policy.md` and its two echoes in
   `features/feature-39-typed-offline.md` (lines 66 and 131, commit `8d1998bac0`) say exactly what the code does.
2. An unrouted catalogue entry is exempt ONLY when all three hold: (a) it belongs to a family the release build excludes;
   (b) it is disabled (no boot route, no control-plane or scheduled channel, no boot rule other than manifest admission);
   (c) it is neither admissible by requirement id nor on any release list or profile. Break EACH condition and see a test
   fail.
3. The route check and the startup check use ONE helper (`release-catalogue-excluded-family.helper.ts`) and cannot disagree.
4. Planted cases: an enabled, an admissible and a listed excluded-family entry are each still refused and named; an unrouted
   entry of no excluded family is still refused.
5. Nothing else is loosened: any catalogued operation outside an excluded family must still be in the build.
6. The builder's statement, checked: the change alters no boot that starts today, because without the build allow-list dev's
   release build is already refused for routes with no catalogue entry.
7. The could-not-determine items the builder lists (id lists under `deploy/` not fed to the check; non-HTTP family
   operations): class each as blocker or follow-up, with the evidence.

Also run the changed spec files and every section of `scripts/ci-local-gates.sh` the changed files feed that needs no
Docker ([36], [43], [44] at least); each command's last line.

A finding blocks only if it lets money be wrong, crosses a tenant or school boundary, bypasses sign-in or permissions, or
lets an operation be admitted or a build start that the clause says must be refused; the rest go under `follow_ups`.

## Verdict

Commit the report with `verdict` (ACCEPT, FIX or REJECT), `head`, `criteria` (command and last line), `findings` (only what
blocks), `follow_ups`, `not_done`. Your final message starts with the verdict line.
