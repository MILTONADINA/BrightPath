# b1229 cloud verify: census pin writers (gate tooling)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/census-pin-writers-20261229`; `git rev-parse HEAD` must start with `4e4ed31a53`, else stop and report. Deliver ONE new branch
> `feature/cloud-verify-b1229-census-pin-writers-4e4ed3` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-b1229-census-pin-writers-4e4ed3-report.json`; push only that branch; no pull request; merge nothing. No MCP tool.

You are an independent, READ-ONLY verifier of gate tooling: try to prove the work wrong. The brief built is
`docs/evidence/cloud-tasks/lead-b1229-build-census-pin-writers.md` (briefs branch); the builder's report is
`docs/evidence/cloud-reports/b1229-census-pin-writers-report.json`.

Answer, each with file and line: CAN THE WRITER HIDE A REGRESSION (a route removed, moved between guards or left without a decider; a partial or
failed measurement written as a pin; a hand-edited pin file)? IS ANY ASSERTION WEAKER than on dev in either census spec (compare them line by
line; same numbers moved; measured must still equal pinned)? Does the writer use the SAME measuring code as the spec? Do the direction rules hold,
with no flag overriding them? Do the node test and both specs pass? Writer rules "may grow, never shrink" are provisional: a disagreement is a
follow-up unless it hides a regression. You may write temporary probes under /tmp only.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (HIGH and MEDIUM, severity and title), `follow_ups`, `not_done`. Your final
message is one line starting with the verdict.

This head also carries the clause INV-VERIFY-240, ONE new gate (`[100]`) in `scripts/ci-local-gates.sh`, and `--expect` (briefs
`lead-b1229-repair-census-pin-writers-2.md` and `-3.md`, CTO rulings: EVERY pin is named-only; `--expect <pin>=<n>` moves a pin only if the
measured value equals n, else non-zero and the file untouched). Read the gate edit: additive only, no existing gate, floor or baseline changed;
the node test floor equals the measured count; the clause is falsifiable and the gate enforces what it says; no-gate-without-a-clause,
spec-traceability and the UNENFORCED baseline no worse than on origin/dev.
