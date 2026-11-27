# BrightPath — AI & Contributor Operating Rules

These rules apply across the repository. Use the references for the boundary
being changed; specialized requirements live in scoped `AGENTS.md` files and
canonical project documents.

## Product Vision

BrightPath is a **multi-surface SaaS platform** for African education
management. It is designed to grow across pre-primary through university and
TVET contexts in all 54 African countries. That is a reach objective, not a
claim that every country, institution type, language, provider, rule or module
is currently supported; an approved release profile names what is actually
available.

## Architecture Overview

```
apps/marketing/     → Next.js SSR       → marketing-plum-sigma.vercel.app
apps/portal/        → Vite React 18 SPA → bright-path-ten.vercel.app (portal + PWA fallback)
apps/flutter/       → Flutter native    → App Store / Play Store
packages/shared/    → TypeScript        → generated/shared types, API operations, capabilities, validation
packages/dart-sdk/  → Dart             → generated API operations, types, capabilities for Flutter
backend/            → NestJS            → brightpath-backend-delta.vercel.app
supabase/           → PostgreSQL        → DB, Auth, Edge Functions, Migrations
```

### Why Two Client Contract Packages?

- `packages/shared/` — TypeScript client projection consumed by the portal now;
  marketing or another web surface may consume approved projections only when
  its profile needs them
- `packages/dart-sdk/` — Dart client projection consumed by Flutter and
  generated/derived from the same backend API spec
- Both packages project the same approved wire types, operations, capabilities
  and validation into different client languages
- NestJS owns the OpenAPI source; the backend does not consume its generated
  client projection and product/release authority remains in the approved specs
  and profile

## Non-Negotiable Rules

### 1. MUI Only (Web Surfaces)

- Use MUI v7 for marketing, portal and PWA; style with `sx` or `styled()`, not new Tailwind code.
- Flutter uses its own Material 3/Cupertino widgets, not MUI.

### 2. Native Means Native

- Flutter is the primary phone product, targeting iOS and Android only.
- No WebView, Capacitor or Cordova primary shell; no embedded React/MUI or desktop Flutter targets.
- Desktop users use the portal; PWA mobile access is a profile-approved fallback.

### 3. Backend API Is Canonical

- All business-data control paths and application-record reads/writes go through the NestJS backend
- Portal/PWA production traffic uses `@brightpath/shared/api` through the same-origin `/api` BFF with its opaque HttpOnly session cookie and CSRF contract; browser JavaScript receives no provider token
- Flutter uses `brightpath_mobile_api` at `packages/dart-sdk/mobile`; native credential custody and release blockers are in `apps/flutter/AGENTS.md`.
- **Never call Supabase database, RPC, Edge Functions, Realtime, or general Storage SDKs directly** from a client for business data or effects
- Direct provider Auth is limited to Flutter and explicitly authorized non-browser clients. Portal login, refresh, recovery, MFA, and logout are mediated by NestJS under [ADR-005](docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md)
- A client may transfer bytes only to the exact short-lived, one-purpose Storage capability issued by an authorized NestJS reservation, then must confirm through NestJS; this is not general Supabase access
- The current portal-persisted Supabase browser session is a documented transitional non-conformance and release blocker, never an accepted final design

### 4. Auto-Generated Files Are Off-Limits

Never hand-edit:

- `apps/portal/src/integrations/supabase/types.ts`
- `apps/portal/src/integrations/supabase/client.ts`
- `supabase/config.toml`
- Any generated OpenAPI client code. Replace it only through the canonical,
  pinned generation scripts, then review the whole diff and run freshness/
  conformance checks.

### 5. Migrations Only

- Database changes go through `supabase/migrations/`, named `YYYYMMDDHHMMSS_description.sql`.
- Enable RLS on new tables and include `tenant_id` on tenant-scoped transactional tables.
- Global/public/provisioning/control-plane tables require a closed catalogue class, server-derived scope and independent authorization review; omission is not a wildcard.

### 6. Offline Safety

- Release profiles name the exact offline-capable part of each enabled journey; provider ceremonies, authoritative settlement, uncached first loads and revoked data may require connectivity.
- Native durable intent uses generated allowlisted operations in Drift/SQLite, with explicit conflict/indeterminate states and custody-aware quarantine/purge; never queue arbitrary HTTP mutations.
- PWA Service Worker/IndexedDB storage is limited to approved resources/data. Never cache private signed file URLs or replay generic writes.
- Portal caching/exports require approval by data class and workflow; marketing has no authenticated offline business data.

### 7. African Context and Release Scope

- Preserve expansion across countries, institution types, currencies, scripts, calendars and payment/communication rails. Discovery languages/providers are candidates, not activation defaults.
- Each enabled journey needs profile evidence for shared devices, accessibility, data cost, adverse networks, safe recovery and honest offline/RPO limits.
- Enabled critical journeys are measured on a current obtainable low-end Android device and adverse network representative of the cohort; device/memory/network thresholds are versioned evidence.

### 8. Tenant Isolation Is Mandatory

- Client navigation/guards are presentation controls only. NestJS authorization
  and explicit tenant plus applicable school/resource predicates are the
  authoritative application boundary.
- Supabase RLS independently protects roles that do not bypass it. Backend
  Prisma uses `service_role` and bypasses RLS, so RLS can never repair an
  unscoped backend query.
- Log authorization denials without leaking protected identifiers or payloads.

### 9. One Source of Truth for Contracts

- Operation/capability vocabulary and actor inputs are defined in the backend,
  published via OpenAPI or the accepted release contract, and consumed by both
  web and Flutter. Role labels/rank/wildcards never create authority.
- Domain types: defined in backend DTOs/entities, generated into TypeScript and Dart
- Validation rules: backend is authoritative; clients may duplicate for UX but backend enforces

For backend DTO validation, pagination, security headers, idempotency and
canonical test receipts, use `backend/AGENTS.md`; for native session/offline
implementation and release controls, use `apps/flutter/AGENTS.md`; for migrations
and Edge Functions, use `supabase/AGENTS.md`. These requirements also apply to
cross-directory changes affecting those boundaries.

## Development Commands

```bash
pnpm install                         # Workspace dependencies
pnpm --filter @brightpath/portal dev # Portal, localhost:8080
pnpm --filter marketing dev          # Marketing, localhost:3000
pnpm --filter backend start:dev      # Backend, localhost:3000
pnpm --filter @brightpath/portal test # Vitest unit tests
pnpm --filter backend test           # Jest unit tests; canonical proof differs
pnpm --filter backend swagger:export # backend/openapi.json
bash scripts/ci-local-gates.sh        # Local CI mirror; select it for CI-wide claims
```

Filters match package names, not directories. `pnpm-workspace.yaml` includes
`apps/*`, `packages/*`, and `backend`; Flutter is a standalone Dart/pub project.
Marketing and backend default to the same port, so choose distinct ports when
running both locally. Flutter commands live in `apps/flutter/AGENTS.md`.

## Contextual Architecture References

- Surface ownership, routes and the architecture document index: [Repository Reference](docs/contributing/REPOSITORY_REFERENCE.md).
- Service boundaries and hosting: `docs/architecture/MULTI_SURFACE_BLUEPRINT.md` and the relevant accepted ADR. BrightPath runs NestJS on Vercel (serverless — Render
  was removed); durable realtime follows ADR-003.
- Product requirements: `BLUEPRINT.md` is controlled design input, usable only through `docs/architecture/BLUEPRINT_RECONCILIATION.md`; it is not proof of implementation or release.
- Security/API/UX changes: the corresponding spec in `docs/architecture/specs/` and `docs/architecture/guardrails/SURFACE_GUARDRAILS.md`.
- Phase shipment: `docs/architecture/PREFLIGHT_CHECKLIST.md` defines required gates.

## Quality and Governed Work

### Source guards and verification

- `.claude/hooks/` enforces architecture and file-size limits. Backend services are capped at 200 lines, controllers at 150, portal source at 300 and Flutter library source at 200; spec exemptions and exact classification are defined by the guards. Extract cohesive helpers instead of weakening caps.
- Add invariant checks to `.claude/semgrep/brightpath-invariants.yml`. The Semgrep ratchet may only tighten; current debt is in `.semgrep-baseline` and `scripts/semgrep-invariants-baseline.json`. After reducing debt, use `bash scripts/semgrep-invariants-ratchet.sh --update`.
- `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` governs enforcement. Every gate needs a clause; `UNENFORCED` debt may not grow.
- Use the applicable section of `docs/audit/VERIFICATION.md` for verification or finding closure. Preserve source-bound evidence; reuse checks only when the battery permits and their bound inputs/evidence are unchanged.
- Backend unit tests use transpile-only ts-jest; they do not replace type checking or a production build. Edge tests use the repository-owned locked, least-privilege runner in `supabase/AGENTS.md`.

### Canonical production workflow

For substantial product, platform, verification, release or operational changes,
follow [MASTERPIECE_WORKFLOW.md](docs/architecture/MASTERPIECE_WORKFLOW.md) and
its phase-specific evidence requirements. It owns the specification-integrity
and implementation-conformance questions, traceability chain, audit-round
procedure and completion states. Local implementation completion does not
establish graph admission, code convergence, release readiness or live status.
Code convergence is the stopping condition in docs/architecture/MASTERPIECE_WORKFLOW.md:
Tier A deterministic gates plus the binding-finding ledger, never an LLM verdict
(INV-VERIFY-053).

### Graph-driven work selection

When selecting or resuming governed implementation, audit or release work, use
`docs/architecture/ENGINEERING_GRAPH.md` and run
`scripts/masterpiece/engineering_graph.py next --evidence-dir <retained-private-directory>`
at coherent work boundaries. The graph remains the scheduler; helper tools
and repair loops are subordinate executors, not alternative planners. Repair
loops execute selected nodes. A documentation-only migration or status request does
not itself authorize running the development backlog. Missing semantic approval
and trace links remain open; local graph-check receipts cannot approve product
requirements or sweeps.

Across Codex, Claude Code and Cursor handoffs, reuse the same absolute,
symlink-resolved private evidence directory. Recover its checkpoint with the
primary `handoff-status` command in a fresh process; a new directory cannot
resume the retained handoff.

### Canonical branch topology

- `main` is the permanent production branch; `dev` is the permanent integration
  branch. Direct pushes to either are prohibited.
- The only short-lived human branch namespace is `feature/*`: it starts from
  current `dev` and returns only through a pull request to `dev`. The retired
  `fix/*`, `chore/*`, `release/*` and `hotfix/*` prefixes are rejected.
- Production promotion is a `dev` → `main` pull request using a
  provenance-preserving merge commit; every main advance is immediately
  reconciled by a merge-commit `main` → `dev` pull request.
- Only `dev` may open a pull request to `main`. An urgent production fix is an
  ordinary `feature/*` branch from `dev`, merged to `dev`, then promoted at once
  by a `dev` → `main` pull request followed by the canonical
  `main` → `dev` reconciliation PR.
- BrightPath is private and does not accept fork PRs. Authorized contributors
  use short-lived branches in `MILTONADINA/BrightPath`; authenticated Dependabot
  updates use `dependabot/*` → `dev`.
- The exact ruleset, machine-receipt, ancestry, and maintenance contract is
  [docs/ops/BRANCHING_STRATEGY.md](docs/ops/BRANCHING_STRATEGY.md) and is
  normative under `INV-VERIFY-050`.

## Autonomy and Completion

For an authorized implementation task, continue through implementation, relevant
validation and fixing issues introduced by the change. Stop when the requested
behavior works and its required checks pass, or when a material decision or
unavailable prerequisite blocks the remaining work. Reversible local edits and
applicable local checks need no repeated approval within the authorized scope.
Do not assume every local command is isolated from production.

Existing user authorization carries forward. Product/security/retention or
public-interface decisions outside that authorization, destructive migrations,
production changes, secrets handling and irreversible external actions retain
the owner boundaries in `MASTERPIECE_WORKFLOW.md` and the applicable runbook.
Read-only skills remain read-only. Do not hand-edit canonical lifecycle state
or turn local evidence into production approval.

On resume, the active user request controls the task. Use relevant handoff
context, but plugin banners or remembered work do not start unrelated workflows.
