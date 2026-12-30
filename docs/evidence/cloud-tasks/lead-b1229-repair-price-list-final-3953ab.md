# b1229 cloud repair: price list gates, the LAST round (ledger BM-228)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `fix/price-list-dev-gates-20261229` (`git rev-parse --short=10 HEAD` must print `3953ab3f45`; otherwise stop and report). Push only that branch; no
> amend, rebase or force; open no pull request. Call no MCP tool. Give every long command a timeout.

Read the verdict: `git show origin/feature/cloud-verify-b1229-price-list-gates-3953ab:docs/evidence/cloud-verify-b1229-price-list-gates-3953ab-report.json`.

ROOT CAUSE of three failed rounds: each changed a shared structure (stored columns, catalogue rows) and ran only the tests it thought of.
CTO RULING: DROP THE SIX CATALOGUE ROWS in this repair and do NOT mount `PlatformPricingModule` (its operator authority ignores the capability,
and a catalogue row must bind a live handler). So: the six rows out, and every list or count they touched back to dev's value, by its writer only
(`scripts/census-pins.mjs` naming the pin, the G3.4 writer, the production census and traceability generators), never by hand.
Everything else the piece repairs STAYS: gate [72] on the pricing tables, the RLS lint and the six table entries with the table review file,
restore notes, wire floor and `amount_minor`, the FR-008 DTOs, migration review, the typed-column migration under the earlier conditions.
The release-catalogue check will again show dev's six unmapped pricing routes: that red is dev's own, stays open under ledger BM-228 and BM-244;
say so in the report and do not try to close it.

Before your line run the WHOLE backend jest of release-catalogue, release-authority, common/guards, common/tenancy, ux-journeys,
platform-pricing, auth/role-grants and the money proof suites, all repo-contract tests and the node tests under `scripts/` that read the catalogue.
ZERO reds of your own (compare with `origin/dev`); list every red with whose it is; if one of your own remains, say which and stop.
Append to the builder report. Your final message is one line starting with DONE or PARTIAL.
