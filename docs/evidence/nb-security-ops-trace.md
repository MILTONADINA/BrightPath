# nb-security-ops: writer trace (AC1) and scope decisions

Base: 6224309197. Searched: every model name, mapped table name and raw `INSERT INTO` under `backend/`, `supabase/` (migrations, edge functions), `scripts/`, `deploy/`, `apps/`, `packages/`.
No `INSERT INTO` any of the five tables exists anywhere, and no Prisma `create`, `upsert` or `update` of them exists outside test files.
Generated type files (`apps/portal/src/integrations/supabase/types.ts`, `apps/portal/src/types/database.types.ts`) declare shapes only and are not writers.
RLS census and ratchet files (`docs/evidence/preflight-g3-4-*`, `scripts/*-baseline.json`, `scripts/migration-rls-control-plane-allowlist.json`) name the tables and write nothing.

## J129 security_entry_procedures: no production writer. Scope: school data (tenant and leaf school)

| Reference | Kind |
|---|---|
| backend/src/security-ops/security-visitor-entries.helper.ts:43-50 | reader (newest version) |
| backend/src/security-ops/security-visitor-entries-write.helper.ts:54, :147 | reader, through the helper above |
| backend/src/security/security-visitor-logs.helper.ts:115-119 | reader, through the helper above |
| backend/prisma/schema.prisma (model security_entry_procedures) | model |
| supabase/migrations/20261110124437_33_security_operations.sql:40-53, :76-77, :286, :299, :313 | table, foreign key from visitor entries, row security, revoke, policy |
| `*.spec.ts` under backend/src/security-ops, backend/src/security, backend/src/common; backend/src/departments/FR-004.family-surface-sweep.spec.ts:37 | test seeds and a name pattern |

## J131 security_retention_policies: no production writer. Scope: school data

| Reference | Kind |
|---|---|
| backend/src/security-ops/security-incident-evidence.helper.ts:74-89 | reader (newest version) |
| backend/src/security-ops/security-incident-evidence.service.ts:46 and security-incident-evidence.helper.ts:127 | callers, record kind incident_evidence only |
| supabase/migrations/20261110124437_33_security_operations.sql:199-210, :293, :306, :334 | table, row security, revoke, policy |
| backend/prisma/schema.prisma (model security_retention_policies) | model |
| `*.spec.ts` under backend/src/security-ops and backend/src/common | test seeds |

## J134 security_profile_versions: no production writer. Scope: platform control-plane (no tenant_id)

| Reference | Kind |
|---|---|
| backend/src/common/session-custody/security-profile-version.service.ts:38 | reader (the version the deployment is bound to) |
| backend/src/common/session-custody/session-custody-readiness.service.ts:64 | caller |
| supabase/migrations/20261110124449_34_session_custody_control_plane.sql:45-72, :112-135 | table, append-only trigger, revoke, row security |
| backend/src/common/session-custody/security-profile.helper.ts:4-10 | states the values are "inserted by an operator"; no code does it |

## J199 redirect_allowlist: no production writer. Scope: platform control-plane

| Reference | Kind |
|---|---|
| backend/src/common/security-content/redirect-allowlist.service.ts:34 | reader |
| return-target.helper.ts, rich-text-sanitizer.helper.ts, signup, onboarding, queues and system-email resolvers | callers of the reader service |
| supabase/migrations/20261110124450_79_security_content_control_plane.sql:29-44, :90-101 | table, revoke, row security, policy |

Behaviour with no rows (today in production): the entry list is empty, so `matchRedirectTarget` refuses every target (`origin_not_allowed`).

## J105 user_2fa: NO-WORK. A producer would be a defect

| Reference | Kind |
|---|---|
| backend/src/auth/web-ceremonies/gotrue-mfa-provider.helper.ts:115 and mfa-ceremony.controller.ts:93 | the production second-factor writer: the enrolment ceremony writes the factor at the identity provider |
| supabase/migrations/20261110124501_05_credential_column_quarantine.sql:32-33, :52-55 | user_2fa quarantined: provider is the only TOTP and backup-code authority (feature 05 FR-002, FR-012) |
| backend/src/auth-ceremonies/G3.2.secret-authority-census.spec.ts:66-67 | user_2fa columns classified QUARANTINED |
| backend/src/auth-ceremonies/credential-material-inventory.helper.ts:32-33, :52-53 | the only reader: counts non-null rows of quarantined material |

The audit's reader is a count of material that should not exist, so no lifecycle is built.
