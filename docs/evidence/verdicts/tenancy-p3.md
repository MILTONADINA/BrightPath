VERDICT: ACCEPT — all 25 removed baseline identities are tenant/recipient predicates added beside an already-scoped read, taken from the principal or a server-derived row; each is pinned by a test that fails when the predicate is dropped, and the baseline only shrank.

Branch: feature/b80-cloud8-ten-partition-3-20261218 @ f3f774d4a; BASE 3cb2ce2e9d is an ancestor (14 code commits + 1 report commit, 35 files).
Verifier: independent cloud worker, 2026-12-18. No product, test, gate or spec file changed by me.

Scope classification (my own, from the diff and surrounding code):
- 0 real unscoped calls. Every write/read whose predicate was added already sat behind a tenant-scoped read
  (welfare ensureExists, research scoped read, findPrefectInScope, api_keys/tvet_equipment findFirst {id,tenant_id},
  sms_settings findFirst {tenant_id}, guardian import candidates findMany {tenant_id}, notifications findFirst
  {id,recipient_id,tenant_id}, passkey FOR UPDATE raw read {id,user_id,tenant_id IS NOT DISTINCT FROM}, alumni version
  under event scope). The new predicates are defence-in-depth and behaviour-preserving except that a row moved
  between read and write now gives P2025 instead of a silent update (fail-closed).
- idempotency_keys (interceptor x4, finance-idempotency, stripe refund reservation): the key already embeds the tenant
  namespace and every create writes tenant_id = the same value (interceptor create: tenant_id: tenantId ?? null,
  idempotency.interceptor.ts:603-606; finance-idempotency.service.ts create tenant_id: t; stripe-refund-reservation
  create tenant_id: args.tenantId). Adding tenant_id to the lookup changes nothing for consistent rows; a mismatched
  row becomes invisible and the request fails closed (P2002 on create), never replays. tenantId comes from
  request.user.tenant_id (validated JWT) / profile lookup, never the body.
- JSS restructure: 7 whole-row profiles.findUnique({id:userId}) in jss-assessments.service.ts replaced by one helper
  resolveJssCallerTenant (jss-tenant-guard.ts:80-93) selecting tenant_id only. BASE used only profile.tenant_id
  (8 uses, `git show BASE:...| grep -o 'profile\.[a-z_]*'`), same ForbiddenException('Tenant not found'). This is
  the source of scanned calls 9270 -> 9263 (-7): consolidation, not hoisting a where into a variable to blind the
  checker. The remaining read is the existing triaged identity tenancy-blindspot-triage.md:281 (caller's own
  auth-id row); it is not a new exemption.
- Sanctioned-global: none added. scripts/tenancy-identity-lifecycle-allowlist.json and tenancy-blindspot-triage.md
  unchanged; the 12 entries the report "lists" stay in the baseline as debt. Spot-checked lab-delete-guard (documented
  tenant-blind cascade guard) and pg-queue groupBy (ops queue counts) — classification plausible, not sanctioned here.
- Baseline: scripts/tenancy-invariants-baseline.json diff is 25 deletions, 0 additions (207 -> 182).

Findings:
1. note — jss-assessments.service.spec.ts asserts only the findAll paths; createAssessment/getScores/career writes
   are covered by existing specs (70 suites pass) but a hard-coded-tenant mutant matching the fixture ('tenant-a')
   survives (my mutation M6). Dropping the predicate is caught (M6b). Fixture-tenant values should differ per test.
2. note — new negative tests are mock-shape assertions on `where`, except the interceptor cross-tenant replay test
   (idempotency.interceptor.spec.ts) which exercises behaviour; no DB-level proof for the other 20 sites.
3. note — tenancy-blindspot-triage.md:281 reason text still names resolveJssScoreTenant(); read now lives in
   resolveJssCallerTenant (same file, line 87). Re-word at the next reviewed pin update (report says the same).
4. note — tsc OOMs at the RULES-prescribed 6656 MB heap on this tree (exit 134); passed at 10240 MB.
5. note — 3 added `as unknown as` casts are test-mock casts (repo has 703 spec files with the same pattern), not
   production suppressions.

Commands (last lines):
- node scripts/check-tenancy-invariants.mjs (branch) -> exit 0 "504 findings (TENANCY-001=497, TENANCY-002=7); 182 current / 182 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9263 tenant-scoped calls scanned"
- same on BASE -> exit 0 "... 207 current / 207 recorded identities; ... 9270 tenant-scoped calls scanned"
- node scripts/check-tenancy-invariants.mjs --selftest -> exit 0 "selftest OK: 38 probe and ratchet cases hold"
- npx jest --maxWorkers=3 <70 specs: every changed spec + every spec naming a changed file> -> exit 0 "Tests: 1147 passed, 1147 total"
- NODE_OPTIONS=--max-old-space-size=10240 tsc --noEmit -p tsconfig.json -> exit 0 (no output); 6656 -> exit 134 OOM
- bash -n scripts/ci-local-gates.sh -> exit 0; node scripts/check-spec-traceability.mjs -> exit 0 "PASS"
- No controller/DTO/openapi/spec/ci-local-gates change in range -> OpenAPI freshness and floor checks not applicable.
- grep of added lines for eslint-disable/ts-ignore/as any/.skip/.only/|| true -> none.

My mutation proofs (break -> spec result; restore by cp of saved copy -> result; git diff --quiet clean each time):
- M1 interceptor findFirst drop tenant_id -> 2 failed/57; restored 57 passed
- M2 passkey lease update drop user_id+tenant_id -> 1 failed/10; restored 10 passed
- M3 notification markAsRead drop recipient_id -> 1 failed/147; restored 147 passed
- M4 stock_corrections probe drop tenant_id -> 1 failed/2; restored 2 passed
- M5 finance-idempotency findUnique drop tenant_id -> 1 failed/7; restored 7 passed
- M6 JSS findAll tenant hard-coded 'tenant-a' -> 3 passed (SURVIVED, finding 1); M6b JSS where {} -> 1 failed/3; restored 3 passed
- M7 resolveJssCallerTenant drop no-tenant refusal -> 1 failed/3; restored 3 passed
- M8 alumni publish update drop organization_id -> 1 failed/20; restored 20 passed

Clause-id / gate collisions: branch adds no clause id and no gate; none possible.
Merge note: the baseline JSON is also edited by partitions 4 and 5 (same file, disjoint lines expected); re-run the
checker after merging all partitions.

Not run here: canonical Docker backend verification (no Docker daemon), full ci-local-gates, full backend jest,
pglite repo-contract suite; backend `npm ci` fails (lockfile out of sync) so the pnpm workspace install was used.
