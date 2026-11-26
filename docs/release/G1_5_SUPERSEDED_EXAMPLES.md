# G1.5 superseded-example register

Scope: preflight row G1.5 in `docs/release/V1_PREFLIGHT_EVIDENCE.md`
(checklist line 44). This register lists stale or contradictory examples found
on 2026-11-26 and where each one now points. It is a repository assessment,
not an owner decision, profile amendment or release approval.

Re-run check (repository root): `python3 docs/release/g1_5_stale_examples_check.py`.
It fails if a direct client Supabase SDK call, a client-supplied tenant or a
role-label authorization example appears in an editable, non-historical doc
without a `SUPERSEDED (preflight G1.5` marker in the 15 lines above it. It
skips `docs/audit/`, `docs/architecture/`, `docs/product/` and `docs/release/`
(history, digest-bound or canonical sources) and files whose first 15 lines
already carry a historical/superseded banner. Its pattern list is fixed, so a
pass does not prove that no other stale wording exists.

## A. Marked superseded in this change

| Path:line (marker) | Stale example | Canonical source |
| --- | --- | --- |
| `docs/runbooks/database-performance.md:153`, `:161` (examples `:166`, `:170`) | Client `supabase.from("students")` query and pagination fix | `AGENTS.md` rule 3; `PLATFORM_INVARIANTS_SPEC.md` INV-CONTRACT-012; `API_DESIGN_SPEC.md` §1; ADR-005 |
| `docs/runbooks/resource-usage.md:253` (examples `:257`, `:261`) | Client `supabase.from` "load whole table" fix | same as above |
| `docs/runbooks/resource-usage.md:285` (examples `:294`, `:300`) | Portal `src/integrations/supabase/client.ts` connection-pool advice | same; backend pooling is the NestJS Prisma client |
| `docs/runbooks/resource-usage.md:390` (example `:394`) | Client join query for N+1 fix | same as above |
| `docs/features/PARENT_AUTO_CREATION.md:95` | Direct `supabase.rpc('send_parent_activation_email')`; no NestJS operation for it was found in `backend/src` or `apps/portal/src` | `AGENTS.md` rule 3; INV-CONTRACT-012; `OWNER_DECISION_QUEUE.md` row 10 (staff-only invitations) |
| `docs/frontend/FRONTEND_STATUS.md:5` (stale text `:55`, `:71`, `:83`) | "Approved pattern" hooks + `@/lib/api`; client RBAC guards as a control | `AGENTS.md` rules 3 and 8; `@brightpath/shared/api` via the `/api` BFF (ADR-005) |
| `docs/backend/SECURITY_CHECKLIST.md:20` (rows `:30`–`:32`) | `RolesGuard` + `@Roles()` presented as the authorization model | `docs/architecture/RBAC.md:56–57`; INV-AUTHZ-001, INV-AUTHZ-016; ADR-006; `AGENTS.md` rules 8–9 |
| `docs/backend/ENDPOINT_COVERAGE_MAP.md:90` (line `:100`) | Tenant taken "from header/query/body"; `@Roles()` as the decision | same as above |
| `docs/api/WEBHOOKS.md:116` (example `:124`) | Edge log insert with no `{ error }` check and no `tenant_id` | `supabase/AGENTS.md` "Edge Function correctness"; `supabase/functions/stripe-webhook/dedup-tenant.ts` |

## B. Already marked before this change (reviewed, unchanged)

Render hosting: `docs/LAUNCH_STATUS.md:3`, `docs/LAUNCH_RUNBOOK.md:3`,
`docs/SPRINT_2_RESULTS.md:3`, `docs/cloud-infrastructure-setup.md:3`; the
historical-control class in `scripts/masterpiece/corpus-contract.json` covers
the CTO, handover, audit and sprint snapshots. Process-local SSE and direct
Realtime: `docs/architecture/OVERVIEW.md:87`; `docs/contributing/REPOSITORY_REFERENCE.md:50`.
Role rank: `docs/architecture/RBAC.md:56`; `docs/contributing/REPOSITORY_REFERENCE.md:59`.
The October hosting row is annotated as amended at
`docs/product/owner-decisions/OWNER_DECISION_QUEUE.md:52`.

## C. Contradictions not resolved here (open release inputs)

These were not edited. Each needs the owner or the bound-edit procedure.

1. Production host. `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:72`
   (OWNER-2026-11-07-C) leaves the production host open. These still state a
   host as current:
   - `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:299` (hosting: Vercel and Supabase).
     This file is digest-pinned (`docs/product/pending-bound-edits/README.md`),
     so it changes only through a pending bound edit. The 2026-11-25 pending
     patch does not change this row.
   - `docs/architecture/PREFLIGHT_CHECKLIST.md:23`, `:165`–`:167` (Vercel as backend/web host; Gate 7).
   - `docs/architecture/MULTI_SURFACE_BLUEPRINT.md:87`; root `AGENTS.md:139`;
     `CLAUDE.md:461`. Root adapters are outside this worker's writable paths.
   - The banners in section B name Vercel/ADR-002 as current.
   The no-Render and serverless-tolerance requirements stay valid under any
   host. Only the named-host claim conflicts with the owner decision.
2. Learner onboarding. The spec gap at `FIRST_SCHOOL_PORTAL_V1.md:320`–`:329`
   is superseded by `OWNER_DECISION_QUEUE.md:58` (row 13: LB-06-F01 Path 1,
   administrator typed entry, not operator-run onboarding). The pending patch
   `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch`
   adds the learner-onboarding rows. Until it is applied under the bound-edit
   procedure, the profile bytes still show the old gap.
