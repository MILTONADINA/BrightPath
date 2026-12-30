# b1229 cloud verify: census pin writers (gate tooling)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/census-pin-writers-20261229`; `git rev-parse HEAD` must start with `0664d5206a`, else stop and report. Deliver ONE new branch
> `feature/cloud-verify-b1229-census-pin-writers-0664d5` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-b1229-census-pin-writers-0664d5-report.json`; push only that branch; no pull request; merge nothing. No MCP tool.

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
