# b1229 cloud build: operator-claims-signal-screens

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-integration-operator-release-20261229` (head 192eb4545547c9cda82b28e8adf440c3a8dcd411, verifier ACCEPT). Deliver ONE new branch `feature/cloud-b1229-b3-operator-claims-signal-screens`; push only that branch; open no pull request;
> merge nothing into dev; no rebase, no force. Call no MCP tool.

The operator server routes for these items exist on the base and are accepted. No operator can do any of them: the portal screens are missing. Build the screens; change the server only where this brief says so.

Items (roadmap J number: operation):
- J023 profile.claims.read: an operator reads a TENANT's claims. Today the screen calls only the own-tenant route: add a tenant picker and call the operator route (profile.claims.tenant_read).
- J024 profile.claims.check: check a claim.
- J025 profile.budget.record: record a budget.
- J026 profile.locale.admit: submit AND admit a locale.
- J027 ops.signal_inventory.approve: draft AND approve a signal inventory (the Signals screen is read-only today).
A second session builds the release-control screens (J028-J032, J034) at the same time and touches the same menu and binding files: keep every line you add to a shared menu, route or binding file in ONE contiguous block commented `operator claims and signals`; its lines go after yours at the join.

FOR EVERY ITEM: menu entry shown by the stored operator grant (never a role label); pickers instead of typed or pasted ids; where the route needs a step-up, the dialog asks for it BEFORE the write (see the step-up prompt and apps/portal/src/lib/api/step-up-signal.ts; `LIFECYCLE.STEP_UP.REQUIRED` does not open it today); where the route says a second operator approves, the drafter cannot; "no roster installed" (OPERATOR_ROSTER_UNVERIFIED) is shown in clear words, not as a generic error; new catalogue rows disabled, on no release list, with their own pending requirement ids (at least three segments); a real-route test that ADMITS a live operator grant through an installed TEST roster and REFUSES without the grant, without step-up, and in a support session. No stand-ins. A signed roster on the host is an owner act: do not build or fake it outside tests.
MUI only; portal files at most 300 lines, controllers 150, services 200. Requirement row and acceptance criteria in the feature file, failing test, code, passing test; only the tests the spec names. Search the pushed heads on origin first and do not build what a branch already has; name it.
A question: deny-by-default, mark PROVISIONAL, name it, do not wait. Always run the whole `backend/src/release-catalogue` folder and `backend/src/release-authority/production-mode-admission-census.spec.ts`, plus `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs` (no new finding of yours). No `as any`; no gate, baseline (except removing your own now-mapped line from a shrink-only list), workflow, release profile, register or protected file edit. NEVER regenerate the Dart client. The repository is public: no secret or personal data; never read .env or settings files.
Report `docs/evidence/cloud-reports/b1229-operator-claims-signal-screens-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `missing` (per item, file:line), `questions`. Your final message is one line starting DONE or PARTIAL.
