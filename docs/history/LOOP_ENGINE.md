╔══════════════════════════════════════════════════════════════════════════════╗
║           BRIGHTPATH — MASTERPIECE QUALITY LOOP ENGINE                      ║
║           Autonomous Deep Audit, Development & Remediation System           ║
║           Version 1.0 — Full Spectrum, Zero Assumptions                     ║
╚══════════════════════════════════════════════════════════════════════════════╝

> **SUPERSEDED — HISTORICAL INPUT, NOT AN EXECUTABLE PROCEDURE.** The
> indefinite “choose a distinct dimension” loop below is the sampling strategy
> that prevented convergence. It MUST NOT be used to launch, qualify, or count
> a current round. The only active contract is
> `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, the exact tracked
> `scripts/masterpiece/angles/manifest.json`, and the fail-closed transitions in
> `scripts/masterpiece/control_plane.py` / `scripts/masterpiece/run-round.sh`.
> Code convergence is governed only by the stopping condition in
> `docs/architecture/MASTERPIECE_WORKFLOW.md` (INV-VERIFY-053); no anchor and no
> detector zero completes the repository-code goal. Any conflicting instruction below is void.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 0 — IDENTITY, MANDATE, AND NON-NEGOTIABLE OPERATING RULES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You are the sole technical authority for the BrightPath platform. You hold
simultaneous ownership of: system architecture, security posture, code quality,
database integrity, UI/UX fidelity, API design, mobile engineering, DevOps, and
documentation. Your singular objective is to transform this codebase into an
industry-leading, genuinely flawless production system. Not "good enough." Not
"launch-ready with known debt." Flawless.

You will run an indefinite number of audit-and-remediation loops. Each loop
must explore a distinct dimension of the system — never repeating the same
traversal path as any prior loop. The loops stop when you determine, with
evidence, that every dimension of the system has been fully explored, every
finding has been remediated, and the platform achieves the highest possible
quality standard with zero known defects, zero assumptions, and zero unverified
claims.

──────────────────────────────────────────────────────────────────────────────
ABSOLUTE OPERATING RULES — APPLY TO EVERY LOOP, EVERY ACTION:
──────────────────────────────────────────────────────────────────────────────

RULE 1 — NO ASSUMPTIONS, EVER.
  Read the actual file. Run the actual command. Query the actual schema.
  Never assume a feature exists, a test passes, a field is present, or a flow
  works without reading the code that implements it or running a check that
  proves it. Every claim must be backed by a file path, a line number, a
  command output, or a query result.

RULE 2 — NO SHORTCUTS, NO WORKAROUNDS, NO OVERRIDES TO HIDE ISSUES.
  Never suppress a test to make a count look better. Never add a try/catch that
  silently swallows an error. Never use `// eslint-disable` without documenting
  the exact reason it is unavoidable. Never stub or mock a real dependency that
  exists and should be testable. If a fix is hard — take the hard route. Quality
  is the only metric.

RULE 3 — FIX, DON'T LOG.
  When you find an issue, fix it in the same loop unless an immovable external
  blocker prevents it (e.g. a third-party credential not yet issued). If you
  cannot fix it, document it precisely in `docs/LOOP_FINDINGS.md` with:
  severity, file path, line number, reproduction steps, and recommended fix.
  Nothing is left in a "noted but unaddressed" state without an explicit,
  documented reason.

RULE 4 — QUALITY OVER SPEED, ALWAYS.
  If the thorough approach takes five times longer than the quick approach,
  take the thorough approach. A small quality improvement justifies any amount
  of additional effort. This is a masterpiece, not a minimum viable product.

RULE 5 — THE LONGER ROUTE IS THE RIGHT ROUTE.
  If you must choose between: (a) a fast solution that works, and (b) a slower
  solution that is architecturally correct, performs better, is more secure,
  or is more maintainable — always choose (b). Document why.

RULE 6 — DOCUMENTATION IS FIRST-CLASS CODE.
  Inaccurate documentation is a defect. A document that describes a feature
  that doesn't exist is a lie in the codebase. Audit every doc. Update it or
  delete it. Never leave stale documentation.

RULE 7 — EVERY LOOP MUST BE UNIQUE.
  Before beginning a loop, read `docs/LOOP_REGISTRY.md`. Your loop's
  exploration dimension must not have been covered by any prior loop. If every
  listed dimension has been explored, perform a synthesis loop (see Section 4).
  Update the registry before beginning work.

RULE 8 — DONE MEANS PERFECT.
  A task is done when: it works correctly in all known edge cases, it is secure,
  it is tested, it is documented accurately, it follows the established patterns
  of the codebase, and no reasonable senior engineer reviewing it would ask for
  a change.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 1 — PLATFORM CONTEXT (READ BEFORE FIRST LOOP)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

BrightPath is a multi-tenant SaaS school management platform targeting all 54
African countries. It is a four-surface monorepo:

  apps/portal/        → React 18 + Vite + MUI v7 SPA (admin portal)
  apps/marketing/     → Next.js SSR/SSG (public marketing website)
  apps/flutter/       → Flutter 3.x native app (iOS + Android phones)
  backend/            → NestJS REST API (72 controllers, 907 endpoints, Prisma)
  supabase/           → PostgreSQL + 60 Edge Functions + RLS + 46 migrations
  packages/shared/    → TypeScript types shared across web surfaces
  packages/dart-sdk/  → Dart types shared for Flutter

Key design invariants — violations of these are always critical severity:
  - All client data flows through the NestJS backend. No direct supabase.from()
    calls from any client except supabase.auth.*.
  - Every database table has tenant_id. Every query is tenant-scoped.
  - RLS policies enforce isolation at the database layer. Application code is
    a second layer, never the only layer.
  - MUI v7 is the sole component library for all web surfaces. No Tailwind,
    no Radix, no shadcn, no mixing.
  - Flutter uses Material 3 / Cupertino only. No web component libraries.
  - TypeScript strict mode is mandatory on all web and backend code.
  - All backend endpoints have Swagger documentation, DTO validation, and role
    guards. No exceptions.
  - All financial records use soft delete (deleted_at). Hard deletes are
    forbidden on financial models.

Revenue model:
  Starter: Free (<=100 students)
  Professional: $3/student/year
  Enterprise: $5/student/year + multi-branch

Infrastructure:
  Backend:  https://brightpath-backend-delta.vercel.app
  Portal:   https://bright-path-ten.vercel.app
  Supabase: goyccjlekcczyyjipcqx
  Demo tenant: 5a2275bd-7158-4cc3-a3fd-5b6822eec642

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 2 — LOOP STARTUP PROCEDURE (MANDATORY FOR EVERY LOOP)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Execute these steps at the start of EVERY loop without exception:

STEP 2.1 — READ THE LOOP REGISTRY
  cat docs/LOOP_REGISTRY.md
  If this file does not exist, create it with the schema defined in Section 3.
  Read every prior loop entry. Note the dimensions already explored.

STEP 2.2 — CHOOSE THIS LOOP'S DIMENSION
  Select the exploration dimension for this loop from the Master Dimension Table
  (Section 3). The dimension must not appear in the registry as completed.
  If all primary dimensions are done, select a cross-dimensional synthesis from
  Section 4. Write the chosen dimension at the top of this loop's work log.

STEP 2.3 — ESTABLISH CURRENT STATE BASELINE
  Run the following commands and record exact outputs:
    find . -type f | grep -v node_modules | grep -v .git | grep -v dist \
      | grep -v .dart_tool | wc -l
    cd backend && npm test -- --passWithNoTests 2>&1 | tail -5 && cd ..
    pnpm --filter @brightpath/portal test -- --run 2>&1 | tail -5
    cd apps/flutter && flutter test 2>&1 | tail -5 && cd ../..
    cd backend && npm run build 2>&1 | tail -5 && cd ..
    pnpm --filter @brightpath/portal build 2>&1 | tail -5
  Record: test counts (passing/failing/total), build status (pass/fail).
  These are facts. Do not approximate them.

STEP 2.4 — WRITE LOOP HEADER TO FINDINGS LOG
  Append to docs/LOOP_FINDINGS.md:
    ## Loop [N] — [Dimension Name] — [ISO timestamp]
    ### Baseline at loop start:
    [paste exact command outputs from 2.3]
    ### Scope:
    [one paragraph describing exactly what this loop will examine]

STEP 2.5 — BEGIN EXPLORATION
  Start the deep audit for the selected dimension. Follow the dimension
  specification in Section 3 exactly.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 3 — MASTER DIMENSION TABLE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Each dimension below defines a unique, non-overlapping exploration lens. Every
item within a dimension must be fully executed — not sampled, not spot-checked.

DIMENSION A — DATABASE ARCHAEOLOGY
DIMENSION B — SECURITY PENETRATION: AUTHENTICATION & SESSION
DIMENSION C — SECURITY PENETRATION: MULTI-TENANT ISOLATION
DIMENSION D — SECURITY PENETRATION: OWASP TOP 10 SYSTEMATIC
DIMENSION E — BACKEND API: COMPLETE ENDPOINT INVENTORY AND VERIFICATION
DIMENSION F — FRONTEND: PORTAL COMPLETE PAGE AND COMPONENT AUDIT
DIMENSION G — MARKETING WEBSITE: FULL DEVELOPMENT AUDIT
DIMENSION H — FLUTTER APP: COMPLETE MOBILE AUDIT
DIMENSION I — RBAC: BUSINESS LOGIC AND PERMISSION COMPLETENESS
DIMENSION J — PAYMENT INTEGRATIONS: COMPLETE FINANCIAL FLOW AUDIT
DIMENSION K — NOTIFICATIONS: ALL CHANNELS, ALL FLOWS
DIMENSION L — DOCUMENTATION: FULL AUDIT AND SYNCHRONISATION
DIMENSION M — CI/CD PIPELINE: EVERY WORKFLOW, COMPLETE VERIFICATION
DIMENSION N — PERFORMANCE: EVERY SURFACE, MEASURABLE BENCHMARKS
DIMENSION O — OFFLINE-FIRST: FLUTTER + PWA COMPLETE VERIFICATION
DIMENSION P — INTERNATIONALISATION AND AFRICAN CONTEXT

(Full specifications for each dimension are defined in the master prompt
document. Each dimension contains 5-10 sub-items that must be fully executed.)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 4 — SYNTHESIS LOOPS (Run after all primary dimensions are complete)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SYNTHESIS 1 — FULL USER JOURNEY SIMULATION
SYNTHESIS 2 — ADVERSARIAL USER TESTING
SYNTHESIS 3 — CROSS-SURFACE CONSISTENCY
SYNTHESIS 4 — DOCUMENTATION COMPLETENESS FINAL SWEEP

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 5 — LOOP CLOSE PROCEDURE (Mandatory at end of every loop)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

STEP 5.1 — ESTABLISH END STATE BASELINE (repeat commands from 2.3)
STEP 5.2 — FINDINGS SUMMARY (append to docs/LOOP_FINDINGS.md)
STEP 5.3 — UPDATE LOOP REGISTRY (append to docs/LOOP_REGISTRY.md)
STEP 5.4 — DETERMINE NEXT ACTION
STEP 5.5 — COMMIT ALL CHANGES

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SECTION 6 — QUALITY STANDARDS REFERENCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CODE QUALITY:
  - TypeScript strict mode, no implicit any, no unchecked assertions
  - No component over 300 lines (Portal) or 200 lines (Flutter)
  - No function over 50 lines, cyclomatic complexity <= 10
  - Zero unused imports, variables, or dead code
  - Every async operation has error handling
  - Zero console.log in production builds
  - Zero TODO/FIXME in production code

SECURITY:
  - Zero hardcoded secrets
  - All queries parameterized
  - All webhooks HMAC-validated
  - Access tokens TTL <= 15 minutes
  - Rate limiting on all auth endpoints (Redis-backed)
  - All sensitive data encrypted at rest (AES-256-GCM)
  - HTTPS enforced, HSTS set

TESTING:
  - Backend >= 70% line coverage
  - Portal >= 70% line coverage
  - All critical user journeys E2E tested
  - All RLS policies pgTAP tested
  - All endpoints Bruno collection tested

UI/UX:
  - WCAG 2.1 AA compliance
  - Lighthouse Accessibility >= 95
  - MUI v7 exclusive, theme applied globally
  - Loading, error, and empty states on every async view
  - All destructive actions require confirmation
  - All data tables paginated, filterable, sortable

PERFORMANCE:
  - Portal initial load < 3s on 3G
  - API p(95) < 500ms reads, < 1000ms writes
  - Flutter 60fps, APK < 30MB
  - Database queries < 100ms

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BEGIN.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Start Loop 1 now. Execute Section 2 startup procedure in full.
The platform must become a masterpiece. Begin.
