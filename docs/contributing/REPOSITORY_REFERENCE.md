# Repository Reference

Use this reference when assigning workflow ownership or locating architecture
authority. Paths below are relative to the repository root. Availability remains
governed by the approved release profile, not by this directory map.

## Surface Boundaries

### What Goes Where

| Workflow Type | Surface | Why |
|--------------|---------|-----|
| SEO-critical public pages | Marketing | SSR needed |
| Tenant/school setup | Portal | Complex forms, desktop workflow |
| Billing/subscriptions | Portal | Financial admin, desktop |
| User/role management | Portal | Data-heavy admin |
| Report generation & export | Portal | Dense data, printing |
| Platform admin | Portal | Internal ops |
| Daily attendance marking | **Native App** | High-frequency, offline, mobile |
| Grade viewing (student/parent) | **Native App** | Quick access, push notifications |
| Teacher-parent messaging | **Native App** | Real-time, push notifications |
| Timetable viewing | **Native App** | Daily reference |
| Nurse clinic visits (when separately specified/enabled) | **Native App** | Point-of-care, mobile |
| Security guard rounds (when separately specified/enabled) | **Native App** | Field operations |
| Quick approvals (only named operations when enabled) | **Native App** | On-the-go decisions |
| Student fee payment (only the approved provider operation) | **Native App** | Mobile collection without assuming M-Pesa or any provider |

### Route/Screen Ownership

```
Marketing site    → /pricing, /features, /contact, /privacy, /terms
Admin portal      → /portal/* (admin, finance, exams, HR, settings, reports)
Native app        → attendance, grades, messaging, timetable, notifications, approvals
Platform admin    → /platform/* (tenant management, feature flags, billing)
Auth/onboarding   → surface-specific BFF web ceremonies or native Auth + NestJS principal binding; never a shared credential implementation
```

See `docs/architecture/ROUTE_CLASSIFICATION.md` for full inventory.

## Key Architecture Files

| File | Purpose |
|------|---------|
| `AGENTS.md` | Root operating rules |
| `BLUEPRINT.md` | Controlled product/domain design input; usable only through exhaustive `BLUEPRINT_RECONCILIATION` disposition |
| `docs/architecture/MULTI_SURFACE_BLUEPRINT.md` | Current multi-surface architecture target; not a substitute for the root Blueprint or release evidence |
| `docs/architecture/NATIVE_APP_ARCHITECTURE.md` | Flutter native app architecture package |
| `docs/architecture/ADR/ADR-001-MULTI-SURFACE-DELIVERY.md` | Platform delivery decisions |
| `docs/architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md` | Accepted production backend host; supersedes Render guidance |
| `docs/architecture/ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md` | Accepted cross-instance event/push architecture; supersedes process-local SSE and direct client Realtime |
| `docs/architecture/ADR/ADR-004-PROTECTED-BRANCH-GRAPH-PRESERVATION.md` | Accepted protected-branch topology and provenance contract |
| `docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md` | Accepted portal/PWA production session boundary; current direct browser Auth remains a release blocker |
| `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md` | Accepted group-root, one-school-per-leaf authorization topology and recovery contract |
| `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` | Proposed operation-catalogue and signed release-profile authority; cannot activate before owner decisions and acceptance |
| `docs/architecture/BLUEPRINT_RECONCILIATION.md` | Required ledger for turning `BLUEPRINT.md` into approved requirements and tests |
| `docs/architecture/GAP_ANALYSIS.md` | Superseded tombstone; routes current-state questions to canonical requirements, invariants, evidence and state |
| `docs/architecture/MIGRATION_ROADMAP.md` | Superseded tombstone; old phases, schedules and task instructions are non-normative |
| `docs/architecture/OVERVIEW.md` | Compact current Vercel/NestJS multi-surface orientation; not implementation or release evidence |
| `docs/architecture/RBAC.md` | Capability, relationship, scope and profile authorization model; role rank never grants blanket authority |
| `docs/architecture/SYSTEM_AUDIT_PLAN.md` | Superseded tombstone; audit execution is governed by the invariants, workflow, verification battery and machine state |
| `docs/architecture/PREFLIGHT_CHECKLIST.md` | **Mandatory quality gates per phase — security, UX, API, offline** |
| `docs/architecture/specs/SECURITY_SPEC.md` | Security boundaries: HTTP policy, abuse controls, sessions, transport, errors and privacy |
| `docs/architecture/specs/API_DESIGN_SPEC.md` | API standards: pagination, real-time messaging, file uploads, sync protocol, versioning |
| `docs/architecture/specs/UX_SPEC.md` | UX requirements: market research, screen wireframes, accessibility, offline patterns, data budgets |
| `docs/architecture/ROUTE_CLASSIFICATION.md` | Route-level surface classification |
| `docs/architecture/guardrails/SURFACE_GUARDRAILS.md` | Per-surface rules |
