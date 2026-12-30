REPAIR draft-872: 2 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: CTO sign-off on DELEGATED_CATALOGUE_DECISIONS_20261211 (verdict note 8, not owner-signed); RULES.md install line and tsc heap (see LESSONS)

DELIVER: feature/b80-cloud7-repair-draft-872-20261218 (head: see `git log -1` of this branch; the commit holding this file). BASE 5140b27e12ddc0e05621d321a49844f0031151ce (tip of feature/b80-cloud8-draft-872-20261218, checked equal).
Verdict: origin/feature/b80-cloud3-verdict-draft-872-20261217 docs/evidence/verdicts/draft-872.md.

## What changed
1. blocker (census stale): ran `node scripts/check-portal-release-calls.mjs --write`; docs/security/inventories/portal-release-calls.{json,md} regenerated.
   Reviewed diff: 14 rows only, each UNCATALOGUED/no -> OK/yes for the newly listed ids (attendance.policy.current/list, attendance.session.read/roster,
   publication.grade.decide/publish/draft.save, ...); counts OK 69->83, UNCATALOGUED 4514->4500, NOT-ENABLED 621 unchanged.
   The inventory header already states "Proposed list A requirement membership only; NOT signed operation admission": "yes" is static scope, not admission.
2. blocker (selfhost smoke): the cause was the smoke driver itself still treating the two reads as uncatalogued gaps.
   deploy/selfhost/practice/first-school-smoke.mjs now does a real independent readback `GET /api/v1/attendance/policies/current` after publish
   (id, `published`, configuration deep-equal); the roster gap is re-reasoned `roster-read-requires-configured-session` (needs an enrolled class, still a GAP).
   The practice profile selects every list-A row by requirement (practice-root-core.cjs:113-117), so attendance.policy.current (BP-ATTENDANCE-POLICY-001) is served there.
   deploy/selfhost/tests/first-school-smoke.test.mjs: both bindings moved to the mapped list; fake server serves /policies/current; request sequence +1,
   refusal loop 11 -> 12 indices (covers the new request), new asserts for the readback PASS line and the re-reasoned roster GAP line. No assertion removed.
   docs/deployment/HOSTED_RUNBOOK.md table rows for attendance policy / mark+readback updated to match.
3. should-fix: enrolment-grant-scope.helper.spec.ts `as unknown as` replaced with `Reflect.get(controller.prototype, method)` + a typeof narrow.
   Added-line suppression scan over BASE..DELIVER: no hits.

## Commands (last lines)
- `node --test scripts/check-portal-release-calls.test.mjs` -> `# pass 19` `# fail 0` (exit 0)
- `node --test deploy/selfhost/tests/first-school-smoke.test.mjs` -> `# pass 7` `# fail 0` (exit 0)
- every deploy/selfhost/tests/*.test.mjs: the same 8 files fail at BASE and at DELIVER with identical fail counts
  (backup-restore 2, envoy-query-apikey 4, image-pins 1, practice-school 1 [needs backend/dist], provider-account-limiter 1, provider-edge 7,
  provider-session-logout 3, public-jwks 7); all others exit 0. Environmental (no docker/build), not introduced here.
- `npx jest src/enrolment-create` -> `Tests: 160 passed, 160 total`; eslint on the changed spec -> exit 0
- `node scripts/check-release-catalogue.mjs` -> `release-catalogue: entries=169 failures=0 ... unmapped_new=0` (exit 0)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0); `bash -n scripts/ci-local-gates.sh` -> exit 0
- backend typecheck `NODE_OPTIONS=--max-old-space-size=11000 tsc --noEmit -p tsconfig.json` -> exit=0, 0 `error TS`
  (the RULES heap 6656 was OOM-killed: exit=134, as the verdict also saw)

## Mutation proofs
- M1 restore BASE portal-release-calls.json -> census test `# fail 1`; regenerated -> `# pass 19`.
- M2 restore BASE first-school-smoke.mjs -> smoke test `# pass 5 # fail 2`; restored -> `# pass 7 # fail 0`.
- M3 add `@SetMetadata("roles", ["admin"])` on EnrolmentPolicyController.publish -> grant-scope spec `1 failed, 16 passed`; restored -> `17 passed`.
- `git status` clean of mutations afterwards (each file copied back).

## Not run here
Canonical docker backend verification (no Docker daemon); full ci-local-gates.sh (needs docker/build); no hosted service touched.

## Collisions
No clause id, gate number or floor added; ci-local-gates.sh and PLATFORM_INVARIANTS_SPEC.md untouched.

## Decisions for the CTO
- Verdict note 8: listings rest on docs/audit/DELEGATED_CATALOGUE_DECISIONS_20261211.md (delegated, not owner-signed). No OWNER-ONLY cell changed.
- RULES.md install line: `cd backend && npm ci --workspaces=false` fails on BASE (backend/package-lock.json out of sync); I used root pnpm install.
- RULES.md tsc heap 6656 MB OOMs on this tree; 11000 MB passes.

## LESSONS
- census stale after catalogue edit | regenerated | catalogue editors are not pointed at check-portal-release-calls (no link from
  scripts/check-release-catalogue.mjs) | class check already exists: check-portal-release-calls.test.mjs real-tree test (gate ci-local-gates.sh:479);
  no new gate added (no clause id reserved) | fails on BASE tree, passes regenerated (M1).
- smoke driver claimed "no-catalogued" for catalogued reads | real readback added | the GAP reasons are prose with no tie to the catalogue |
  class check: the smoke test's mapped/unmapped binding lists against release-catalogue.entries.ts (extended with the two reads) | M2.
- RULES tsc heap OOM | used 11000 MB | RULES.md line | none (coordinator file) | exit=134 vs exit=0 above.
