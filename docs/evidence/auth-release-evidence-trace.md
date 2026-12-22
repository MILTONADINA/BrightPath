# J200 AC1: every reference to `release_evidence` (traced 2026-12-22 on base 6224309197)

Searched with `git grep -i` over the whole tree for `release_evidence`, `releaseEvidence`, `release-evidence`,
`INSERT INTO ... release_evidence`, `release_evidence.(create|upsert|update|delete)` and `from('release_evidence')`.

## The table and its model

| Reference | What it is | Writes? |
|---|---|---|
| `supabase/migrations/20261110124429_80_security_keys_supply_chain.sql:105-123` | `CREATE TABLE`, checks, indexes | DDL only |
| same file `:151`, `:164-166`, `:187` | row security, deny-direct policy, revoke | DDL only |
| same file `:29-39`, `:174-182` | append-only guard function and two triggers | refuses writes |
| same file `:8-22`, `:41`; `scripts/migration-review-declarations.json:2263,3367`; `scripts/migration-rls-control-plane-allowlist.json:424`; `scripts/domain-persistence-contract-baseline.json:247,500` | declarations | no |
| `backend/prisma/schema.prisma:27016-27031` | Prisma model | no |

## Runtime readers

| Reference | What it does |
|---|---|
| `backend/src/auth/security-release-evidence.service.ts:43` | `findMany` for `GET /security/release-evidence` (controller `backend/src/auth/security-keys-supply-chain.controller.ts:124-136`) |
| `backend/src/security/security-supply-chain-posture.helper.ts:141` | `findMany` for the posture block of `GET /security/settings` |

## Tests and generated or descriptive files (no production write)

- Specs with mocked `findMany` only: `backend/src/auth/security-release-evidence.service.spec.ts`,
  `backend/src/security/security-supply-chain-posture.helper.spec.ts`,
  `backend/src/security/security-settings.service.spec.ts:411`, `backend/src/security/security.controller.spec.ts:841-869`.
- `apps/portal/src/integrations/supabase/types.ts:30192` (generated types; the portal reads through NestJS,
  `apps/portal/src/pages/platform/security-posture/ReleaseEvidencePanel.tsx`), `packages/dart-sdk/**` (generated read client).
- `backend/scripts/api-authority-inventory-report.ts` and `release_evidence_current` / `release_evidence_ref` hits under
  `backend/src/common` and `backend/src/alumni*`: unrelated names, not this table.
- No seed, edge function, trigger, SQL function or deploy script inserts a row.

## Two things that look like writers and are not

- The service comment (`security-release-evidence.service.ts:26-29`) says `scripts/verify-vercel-deployment.mjs`
  records the `DEPLOYMENT` row. `git grep release_evidence -- scripts/verify-vercel-deployment.mjs` has no hit.
- The role `bp_release_evidence_writer` (`supabase/migrations/20261110124440_40_ux_evidence_records.sql:136-151`,
  `scripts/release-evidence/record-ux-evidence.mjs`) holds grants on `ux_evidence_records` only.

## Conclusion

**No production writer of `release_evidence` exists.** The alleged gap is confirmed; the lifecycle is built.
