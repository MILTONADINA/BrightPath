# BrightPath

BrightPath is a multi-surface education-management platform being developed for
evidence-approved cohorts in African contexts. The long-term product reach is
pre-primary through university and TVET across diverse countries; that vision
is not a claim that every country, institution type, language, provider or
module is currently production-ready.

> Current status: controlled development and verification. The repository does
> not presently claim production certification. A release requires an approved
> product/profile scope, exact-tree evidence, owner-controlled deployment gates
> and the convergence proof in the masterpiece workflow.

## Surfaces

| Surface | Technology | Responsibility |
|---|---|---|
| Marketing | Next.js SSR/SSG + MUI | Approved public claims, pricing and lead entry |
| Portal | React 18 + Vite + MUI | Desktop administration, configuration, billing and reporting |
| Native app | Flutter | Profile-enabled iOS/Android phone workflows |
| PWA mode | Portal SPA + service worker | Supplemental approved browser fallback |

All business reads and effects go through the NestJS API. Supabase provides
PostgreSQL and identity services behind that boundary. Flutter may use the
approved native Supabase Auth ceremony, while the portal target is the
same-origin BFF in ADR-005. Clients do not access Supabase business tables,
RPCs, Edge Functions or Realtime directly.

The narrow file exception is a backend-issued byte capability: NestJS reserves
and authorizes an exact object transfer, returns a short-lived one-purpose URL
and required headers, and confirms/scans/quarantines the result. This is not
general database or Storage authority.

```text
Marketing browser ───────────┐
Portal/PWA browser ──────────┼──> NestJS on Vercel ──> PostgreSQL/provider adapters
Flutter iOS/Android ─────────┘             │
                                           └──> narrow authorized byte transfer
```

Offline support is defined per journey. Flutter uses scoped Drift projections
and typed durable operations where approved; the PWA does not generically
cache private responses or replay arbitrary requests. Provider, locale,
country, device and performance choices remain candidates until evidence and
an approved release profile activate them.

## Repository layout

```text
apps/marketing/     Next.js public site
apps/portal/        React/MUI portal and supplemental PWA mode
apps/flutter/       Flutter native phone app
backend/            NestJS canonical business API
packages/shared/    TypeScript generated/shared contracts
packages/dart-sdk/  Dart generated API contracts
supabase/           ordered PostgreSQL migrations and server-side functions
docs/               product, architecture, verification and operations records
```

## Start here

Read [AGENTS.md](AGENTS.md) before changing anything. The durable workflow and
sources of truth are:

| Document | Purpose |
|---|---|
| [Product specification](docs/product/PRODUCT_SPEC.md) | Approved/pending outcomes, scope, non-goals and acceptance criteria |
| [Technical Blueprint](BLUEPRINT.md) | Reconciled product/domain design input |
| [Blueprint reconciliation](docs/architecture/BLUEPRINT_RECONCILIATION.md) | Exhaustive disposition and traceability for Blueprint source spans |
| [Platform invariants](docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md) | Clause-addressable rules enforced by the audit loop |
| [Multi-surface architecture](docs/architecture/MULTI_SURFACE_BLUEPRINT.md) | Canonical surface and trust boundaries |
| [Masterpiece workflow](docs/architecture/MASTERPIECE_WORKFLOW.md) | Phase gates, evidence rules, self-improving loop and convergence semantics |
| [Verification battery](docs/audit/VERIFICATION.md) | Exact validation commands and evidence expectations |
| [Branching strategy](docs/ops/BRANCHING_STRATEGY.md) | `main`, `dev`, short-lived branches and protected promotion graph |

Specifications are not followed blindly. A material contradiction, unsupported
claim or finding with no governing clause returns the work to the earliest
affected phase. Tests derive from reviewed, falsifiable acceptance criteria and
must independently fail when the promised behavior is broken.

## Local development

Prerequisites and exact versions are governed by the manifests, lockfiles and
verification receipts. In the normal workspace:

```bash
pnpm install

pnpm --filter @brightpath/portal dev
pnpm --filter marketing dev
pnpm --filter backend start:dev

cd apps/flutter
flutter pub get
flutter run
```

Copy the relevant checked-in environment example for the surface you run. Do
not commit credentials, use production secrets locally, or enable a payment,
messaging, analytics or other provider merely because an integration exists.

## Verification

Focused checks are useful during development, but they are not a release
claim:

```bash
pnpm --filter @brightpath/portal test
pnpm --filter @brightpath/portal typecheck
pnpm --filter marketing typecheck
pnpm --filter marketing test:contracts
pnpm --filter backend build
pnpm --filter backend test
(cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test)
```

Before reporting a backend finding closed, first verify Docker is healthy, then
run the canonical exact-tree battery:

```bash
docker info
node scripts/canonical-backend-verification.mjs run
node scripts/canonical-backend-verification.mjs check
bash scripts/ci-local-gates.sh
```

See the verification document for required ordering, coverage thresholds,
production-mode builds, generated-contract freshness and surface-specific
checks. “Done” additionally requires traceability to production signals and a
recovery control; writing code or obtaining a green partial suite is not
enough.

## Deployment and branches

The application host is Vercel; Render is retired. `main` is production and
`dev` is integration. Work starts from current `dev` on a short-lived
`feature/*` branch (the only human work namespace) and returns through
protected pull requests; only `dev` is promoted to `main`. Production promotion, credentials, migrations, store publication and
other irreversible external actions require the named human authority and
retained receipts.

## Security

Do not report a vulnerability in a public issue. Follow
[SECURITY.md](SECURITY.md). Security and privacy claims must be scoped to the
approved release profile and supported by target-environment evidence; package
presence, prose, badges and historical certifications are not proof.

## License

Proprietary and confidential. All rights reserved; see [LICENSE](LICENSE).
