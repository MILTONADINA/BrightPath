# Frontend Status Report

> Last Updated: 2026-01-17
>
> **SUPERSEDED (preflight G1.5, 2026-11-26):** historical snapshot. Its "approved pattern" (hooks + `@/lib/api`)
> and RBAC-guard next step are superseded: Clients never query Supabase tables, RPC, Edge Functions, Realtime or Storage directly for business data; portal reads go through `@brightpath/shared/api` and the same-origin `/api` BFF, and backend lists paginate through NestJS (at most 100 rows). Canonical: root `AGENTS.md` rule 3, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` INV-CONTRACT-012, `docs/architecture/specs/API_DESIGN_SPEC.md` §1 and ADR-005. Client guards are
> presentation controls only (`AGENTS.md` rule 8).

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | React 18 + TypeScript + Vite 7 |
| UI | MUI 7 (Material Design — MUI-only, see CLAUDE.md Rule 1) |
| State | TanStack React Query 5 |
| Routing | React Router 7 |
| Forms | react-hook-form + Zod |
| i18n | i18next |
| Auth | Supabase Auth + AuthContext |
| RBAC | useCapabilities hook + ROLE_CAPABILITIES |

## Codebase Metrics

| Directory | Count | Notes |
|-----------|-------|-------|
| `src/pages` | 507 files | 56 subdirectories + 73 top-level pages |
| `src/components` | 619 files | 76 subdirectories |
| `src/hooks` | 243 files | 4 subdirectories |
| `src/lib/api` | 94 files | Service layer |
| `src/routes` | 21 files | Route definitions |

## Institution Levels

| Level | Pages | Status |
|-------|-------|--------|
| Pre-Primary (ECDE) | 6 | ✅ Complete |
| Primary | 6 | ✅ Complete |
| JSS (Junior Secondary) | 6 | ✅ Complete |
| Secondary | 7 | ✅ Complete |
| Tertiary | 5 | ✅ Complete |
| TVET | 6 | ✅ Complete |
| University | 6 role subdirs | ✅ Complete |

## Roles Supported

Platform: `platform_admin`, `vendor`
Owner: `school_owner`, `org_admin`
School: `admin`, `principal`, `deputy_principal`, `director_of_studies`, `exam_officer`, `hod`, `finance`
Staff: `teacher`, `lecturer`, `professor`, `instructor`, `nurse`, `counselor`, `librarian`, `lab_technician`
Support: `matron`, `warden`, `catering`, `maintenance`, `it_support`, `stores`
Users: `student`, `parent`

## Architectural Violations Found

> SUPERSEDED (preflight G1.5): historical example, do not copy; clients never query Supabase directly (INV-CONTRACT-012).

### Direct `supabase.from()` in Pages (14 total - 2 fixed)

| File | Status |
|------|--------|
| `EmailWhitelistManagement.tsx` | ✅ Fixed - uses useEmailWhitelist |
| `OfflinePacksManagement.tsx` | ✅ Fixed - uses useOfflinePacks hooks |
| `OwnerPolicies.tsx` | ⚠️ Pending |
| `PlanSelection.tsx` | ⚠️ Pending |
| `exam/AssessmentsManager.tsx` | ⚠️ Pending |
| `hod/DepartmentCommunications.tsx` | ⚠️ Pending |
| `owner/NetworkInstitutions.tsx` | ⚠️ Pending |
| `parent/ParentalConsentPage.tsx` | ⚠️ Pending |
| `settings/ContractOverrides.tsx` | ⚠️ Pending |
| `teacher/Materials.tsx` | ⚠️ Pending |
| `teacher/TeacherAssessments.tsx` | ⚠️ Pending |

> SUPERSEDED (preflight G1.5): historical example, do not copy; clients never query Supabase directly (INV-CONTRACT-012).

**Approved Pattern**: Use hooks + `@/lib/api` layer, not direct Supabase calls in UI.

## Quality Gates

| Check | Status |
|-------|--------|
| Typecheck | ✅ Passes |
| Build | ✅ Passes |
| Lint | ⚠️ 243 warnings |

## Next Steps

> SUPERSEDED (preflight G1.5): historical example, do not copy; clients never query Supabase directly (INV-CONTRACT-012).

1. Refactor 14 pages with supabase.from() violations to use hooks/API layer
2. Create UI_COMPONENT_CATALOG.md
3. Create API_CONTRACTS_EXPECTED.md
4. Verify all routes have proper RBAC guards
5. Audit loading/empty/error states across all pages
