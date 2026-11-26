# Endpoint Coverage Map

> **Last Updated:** 2026-06-07
> **Status:** ✅ All Major Endpoints Implemented

> **Note:** This document is a **partial snapshot** from January 2026. The actual backend now
> exposes **856 documented paths** (see `backend/openapi.json`, regenerated 2026-06-07).
> Notable additions not reflected below include the **Refund API** (Loop 10) and the
> **2026-06-07 portal-crawl gap-fill**: 39 endpoints an authenticated browser crawl found the
> portal calling but the backend lacked — security on-prem (stats/visitors/gate-passes/incidents/
> api-keys/settings/session), platform insights (dashboard metrics/audit search/MRR), organization
> (schools-with-counts/country-preset/config), staff HOD (assignments/eligible/presets), grades
> rubrics + assessment detail, analytics/teacher activity feeds, reports templates, and the new
> AuthCalendarBilling + ExamsMessages modules. Do not use this map as a complete inventory —
> refer to the Swagger/OpenAPI spec (`backend/openapi.json`) for the authoritative endpoint list.

---

## Summary

| Domain | Controller | Endpoints | RBAC | Status |
|--------|------------|-----------|------|--------|
| Students | StudentsController | 15 | ✅ | ✅ |
| Staff | StaffController | 12 | ✅ | ✅ |
| Grades | GradesController | 24 | ✅ | ✅ |
| Finance | FinancialController | 16 | ✅ | ✅ |
| Attendance | AttendanceController | 16 | ✅ | ✅ |
| Institution | InstitutionController | ~50 | ✅ | ✅ |
| TVET | TvetController | 12 | ✅ | ✅ |
| University | UniversityController | 10 | ✅ | ✅ |

**Total Controllers:** 50+  
**All Protected:** SupabaseGuard + RolesGuard

---

## Grades Endpoints ✅

| Route | Method | Roles |
|-------|--------|-------|
| `/grades` | GET | * |
| `/grades` | POST | teacher, admin, hod |
| `/grades/bulk` | POST | teacher, admin, hod |
| `/grades/:id` | PATCH | teacher, admin, hod |
| `/grades/:id` | DELETE | teacher, admin, hod |
| `/grades/student/:id` | GET | * |
| `/grades/report-card/:id` | GET | * |
| `/grades/transcript/:id` | GET | admin, principal |
| `/grades/statistics` | GET | * |
| `/grades/assessments/:id/verify-hod` | POST | hod, admin |
| `/grades/assessments/:id/verify-exam-officer` | POST | admin |
| `/grades/assessments/:id/release` | POST | admin |

---

## Finance Endpoints ✅

| Route | Method | Roles |
|-------|--------|-------|
| `/finance/fee-structures` | GET/POST | admin, bursar |
| `/finance/fee-structures/:id` | PATCH/DELETE | admin, bursar |
| `/finance/stats` | GET | admin, bursar, principal |
| `/finance/invoices` | GET/POST | * |
| `/finance/invoices/:id` | GET/PATCH | * |
| `/finance/payments` | GET/POST | admin, bursar |
| `/finance/payments/:id/receipt` | GET | * |
| `/finance/mpesa/stk-push` | POST | admin, bursar, parent |
| `/finance/mpesa/status/:id` | GET | * |

---

## Attendance Endpoints ✅

| Route | Method | Roles |
|-------|--------|-------|
| `/attendance/records` | GET/POST | admin, teacher |
| `/attendance/records/:id` | GET/PATCH/DELETE | admin, teacher |
| `/attendance/entries` | POST | admin, teacher |
| `/attendance/entries/bulk` | POST | admin, teacher |
| `/attendance/records/bulk` | POST | admin, teacher |
| `/attendance/stats/student/:id` | GET | * |
| `/attendance/stats/class/:id` | GET | admin, teacher, principal |
| `/attendance/stats/school` | GET | admin, school_admin, principal, deputy_principal, senior_master (INV-TENANCY-020) |
| `/attendance/trends` | GET | admin, school_admin, principal, deputy_principal, senior_master (INV-TENANCY-020) |

---

## Security Enforcement

> **SUPERSEDED (preflight G1.5, 2026-11-26):** taking the tenant from a client header, query or body and
> treating `@Roles()` as the authorization decision are superseded. Tenant,
> school and resource scope are derived server-side and authority is an exact
> capability, never a role label or rank. Canonical: `docs/architecture/RBAC.md:56–57`,
> `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` INV-AUTHZ-001 and
> INV-AUTHZ-016, `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md`.

All controllers use:
- `@UseGuards(SupabaseGuard, RolesGuard)` at class level
- `@Roles()` decorator for endpoint-specific access
- Tenant isolation via RolesGuard (tenant_id from header/query/body)
