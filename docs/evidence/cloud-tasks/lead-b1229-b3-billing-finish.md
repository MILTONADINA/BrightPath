# b1229 cloud feature build: billing-finish

> CLOUD FORM (CTO, 2026-12-29, orders O97 and O102: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-b3-billing-finish`; push only that branch; open no pull request; merge nothing into dev;
> no rebase, no force. Call no MCP tool.

BUILD ONLY what each row below says is missing (a snapshot: check dev and the pushed branches, and record instead of rebuilding):

- **J111** (row branch `feature/cloud-b1229-billing@2624997ad5`): Lifecycle backend complete on the branch (join go pending), not on dev. Portal screen not written on any branch checked.
- **J112** (row branch `feature/cloud-b1229-billing@2624997ad5`): Lifecycle backend complete on the branch (join go pending), not on dev. Portal screen not written on any branch checked.
- **J113** (row branch `feature/cloud-b1229-billing@2624997ad5`): Lifecycle backend complete on the branch (join go pending), not on dev. Portal screen not written on any branch checked.
- **J114** (row branch `feature/cloud-b1229-billing@2624997ad5`): Lifecycle backend complete on the branch (join go pending), not on dev. Portal screen not written on any branch checked.
- **P8-66** (row branch `feature/cloud-bind-price-list-20261222@a408fcc537`): Price tables are on dev (unmounted) and the binding mounts them. Billing does not yet read the price list, so 'a new version applies from the next billing period' is not wired; generated clients are join steps.

FINISH feature/cloud-b1229-item-billing-catalogues (63db89a323): plain merge it and fix every HIGH and MEDIUM finding of origin/feature/cloud-verify-b1229-q-billing-catalogues-63db89 (start with the production-mode admission census red on platform.billing_period.list). For P8-66 also merge origin/feature/cloud-bind-price-list-20261222 (a408fcc537). PROVISIONAL rulings (CTO 12-30): platform_billing_quote_charges is unique per provider AND merchant account, NOT per tenant, so one provider payment can never be credited to two schools; the row keeps its tenant and a clash is refused without naming the other tenant. PBR-4 stands. The trial lifecycle is the billing standing sink. The learner-count refusal stays. Migration versions are provisional timestamps; the join renames. billing_term_calendars is under a table review: do not allowlist it. The billing screens themselves (J108) belong to session b3-billing-screens: add screens only where an item of yours has none.

PERSISTENCE BAR (CTO 12-30). Before you hand in, run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`.
Any finding on a table that is not already on origin/dev is yours: fix it by typed columns or child tables with row security, a non-null tenant_id, or
two tables. Never register it, never add a baseline or class entry; if you believe a table is truly platform-wide, say so in the report and leave it
for a review. No JSON column that code decides from, no nullable tenant_id.
HOW. Per item: read origin/dev and the row's branch first; continue a partial branch by a plain merge; never write a second build of a thing that
exists. A missing part that is only a signature, Docker or a recording: record it, build nothing. Write the code, make the type check pass, commit and
push after EACH item. Backend services 200 lines or fewer, controllers 150, portal files 300. LAST STEP: merge the then-current `origin/dev` and list
conflicts left. NEVER regenerate the Dart client (done once on dev). Keep migration names; for a new one say `QUESTION:` how many you need.

THE CODE KEEPS ITS PROTECTIONS: real guards on every route; admission by a stored grant (a role name grants nothing; an unbound source refuses);
every query carries tenant and school or resource predicates; validated DTOs; lists paginated; a NEW operation cites its own pending requirement id
(BM-242), catalogue entry disabled, on no release list; APPEND only to shared catalogue files. Each item reachable from the menu with no typed id.
No requirement register, release profile, enabled-screens or receipt edit; no gate, baseline, workflow or protected file edit; no `as any`. A change
to a money rule or to existing stored rows: do not make it, write `QUESTION:`. The repository is public: no secret or personal data.

Report `docs/evidence/cloud-reports/b1229-b3-billing-finish-report.json`: `verdict` (DONE or PARTIAL), `head`, `built`, `already_on_branch`, `missing`,
`questions`. Your final message is one line starting with DONE or PARTIAL.


CTO 12-30, TABLE REVIEW of billing_term_calendars (PROVISIONAL; this governs over anything above about that table). No allowlist entry by you.
(1) Migration 20261223231300 (edit in place): `GRANT SELECT ON public.billing_term_calendars TO service_role;` with no INSERT; publication is by reviewed migration only.
(2) Readers in billing-period.store.ts (both queries, about lines 134-175) pick the current version first and then the date:
`AND version = (SELECT version FROM public.billing_term_calendars WHERE country=$1 AND published_at <= $now ORDER BY published_at DESC, version DESC LIMIT 1)`;
the spec says each version carries the country's whole calendar, and published_at comes from the database (or the spec says why not).
(3) `EXCLUDE USING gist (country WITH =, version WITH =, tstzrange(starts_at, ends_at) WITH &&)`, with `CREATE EXTENSION IF NOT EXISTS btree_gist` moved into 231300.
(4) The country comes from the school's own stored record (bind BillingScopePort to it); a school without one is refused, never guessed.
(5) Write the spec section for this table's persistence contract (platform table, no tenant_id because a calendar belongs to a country). Spec rows and failing tests first.
