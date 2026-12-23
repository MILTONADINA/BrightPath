# b86 cloud re-check: integration 2, staff permission sources; it gates the next route-adding landing (wanted first)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-staff-permission-sources-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `d1ca5a48ad` (short form); otherwise stop and report. It supersedes pull request 988.
> Deliver ONE new branch `feature/cloud-verify-integration-2-20261222` cut from that head, holding ONLY `docs/evidence/verifier-integration-2-d1ca5a48ad.json`; push only that branch; open no pull request and
> comment on none; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier.

## FIRST: RULE 1, in writing, `SAFE` or `NOT SAFE` for exactly three DENY_ONLY lines (in `rule1_review`)

`backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts` lines 101, 104 and 107, with `deny_only: true` on the three rows in
`release-catalogue.entries.ts` and `fragments/authority-sources.entries.ts`: `POST /api/v1/control/manifest-drafts`,
`POST /api/v1/ops/signal-inventory-drafts`, `POST /api/v1/profile/locales/:locale/evidence-submissions`. Each must be refused for EVERYONE in
EVERY runtime (a deny-only entry admits nobody: prove it on the real guard chain) and the entry must open nothing else.

## Members

Staff permission sources (`b8e30437f0`), research holder families (`05090f41c1`), the tenant owner record (`afb4b10130`), the J101 repair
(`353eaf5c96`), and integration A WITHOUT the two finance pieces: teacher grant reads and the P6 item 51 findings (through the revert head
`e5cd19f4f0`).

## NO VERIFIER HAS SEEN these: read them, each with its own line in `criteria`

1. The signal draft row cites `BP-BLUEPRINT-0420-001`, "the joiner's pick". The rule is NO BORROWED REQUIREMENT IDS: is that id's REGISTERED text
   about signal inventory drafts, or was it borrowed (it is the id the school capability grant routes carry)? If borrowed: FIX.
2. The two migration row-security allowlist entries and their contracts commit (RULE 1: `SAFE` or `NOT SAFE` per entry, with who can read and
   write each table; check DEFAULT grants to `service_role`).
3. Migration renames `215500` and `215600` (order, restore notes).
4. The G3.3 operator-draft rows.
5. The deny-only commit.
6. The owner-record clause renumber to `FR-074/075` and `AS-R7`: no clause id collides.
7. The conflict resolutions in `role-grants.module.ts`, feature 30, G5.5 and `release-catalogue.entries.ts`.
8. The two finance pieces are really gone (no `finance_governance` or `finance_procurement` table, route or entry remains) and gate `[72]` exits 0
   with 554 = 554 (`node scripts/check-domain-persistence-contract.mjs`).

The members' admitting tests use the REAL guard chain and `access_grants` rows only (the tenant owner routes are known to refuse an
invitation-path owner today: a separate piece fixes that: record it, do not hold). The joiner did not rerun the whole `src/release-catalogue`
folder or the repo-contract release-artifact and practice-root tests on this head: run the `release-catalogue` folder.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `rule1_review`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on.
Your final message starts with the verdict line.
