# b86 cloud re-check: integration 2 at fce748b611, the deny-only answer the joiner waits for (wanted first)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-staff-permission-sources-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `fce748b611`
> (short form); otherwise stop and report. It replaces `d1ca5a48ad`.
> Deliver ONE new branch `feature/cloud-verify-integration-2-delta-20261222` cut from that head, holding ONLY `docs/evidence/verifier-integration-2-delta.json`;
> push only that branch; open no pull request and comment on none; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Another session judges the rest of `d1ca5a48ad`. You answer RULE 1, in `rule1_review`,
`SAFE` or `NOT SAFE`, EACH BY NAME, for FOUR places:

1-3. The three `DENY_ONLY_BINDINGS` lines of `backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts` (about lines 101, 104,
107), with `deny_only: true` on the three rows in `release-catalogue.entries.ts` and `fragments/authority-sources.entries.ts`:
`POST /api/v1/control/manifest-drafts`, `POST /api/v1/ops/signal-inventory-drafts`, `POST /api/v1/profile/locales/:locale/evidence-submissions`.
Each refused for EVERYONE in EVERY runtime (prove it on the real guard chain) and the entry opens nothing else.
4. The `release-catalogue-us-39.3.spec.ts` edit (`git diff d1ca5a48ad..fce748b611`, one spec file): the count "5 deny-only rows" became the exact
list of 8 operation ids (the 5 `release.control` rows and the 3 drafts) and the same loop proves all 8 refused and unsupported: is the list of
eight tighter than the count of five; are the five old ids all still in it; are the three new ones exactly the three drafts; is nothing else in
the commit?

The joiner's proof on `fce748b611`: 58 suites, 2148 tests pass; push-checks four PASS with `[72]` 554 = 554. Run the `release-catalogue` folder
and G5.5.

Report `verdict` (ACCEPT or FIX), `head`, `rule1_review` (four named answers), `criteria`, `findings`, `follow_ups`, `not_done`. Your final
message is one line: the verdict and the four SAFE or NOT SAFE answers by name.
