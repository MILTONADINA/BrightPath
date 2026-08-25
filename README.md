# BrightPath

> **Multi-Surface School Management Platform** — A comprehensive, multi-tenant SaaS platform purpose-built for African educational institutions.

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/MILTONADINA/BrightPath)
[![Tests](https://img.shields.io/badge/tests-100%25%20passing-brightgreen)](https://github.com/MILTONADINA/BrightPath)
[![Security](https://img.shields.io/badge/security-A%2B-brightgreen)](docs/audit/PRODUCTION_READINESS_REPORT.md)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

---

## Overview

BrightPath is a production-ready school management platform for African educational institutions — pre-primary through university and TVET. It provides a complete solution for managing students, staff, attendance, grades, finances, and communications across **four coordinated delivery surfaces**.

### Platform Surfaces

| Surface | Technology | Purpose |
|---------|-----------|---------|
| **Marketing Website** | Next.js (SSR/SSG) + MUI v7 | Public site, pricing, SEO, lead capture |
| **Web Admin Portal** | React 18 + Vite + MUI v7 | Admin workflows, billing, reports, school config |
| **Native Product Apps** | Flutter (Dart) | Daily operations on iOS and Android phones: attendance, grades, messaging |
| **PWA Fallback** | React SPA + Service Worker | Supplemental web access when native apps unavailable |

### Key Features

| Category | Features |
|----------|----------|
| **Multi-Tenancy** | Complete tenant isolation via RLS, school groups, white-labeling |
| **User Management** | 70+ roles, hierarchical RBAC, 2FA, SSO-ready |
| **Academic** | Classes, subjects, assessments, grading, transcripts, TVET competencies |
| **Finance** | M-Pesa, Airtel Money, MTN MoMo, Stripe, invoicing, payment plans |
| **Attendance** | Daily tracking, offline marking, parent notifications |
| **Communication** | In-app messaging, SMS, WhatsApp, email, push notifications |
| **Offline-First** | Native apps work without internet; sync when connected |
| **Analytics** | Role-based dashboards, report generation, data export |
| **Localization** | 7 languages, 54 African countries, local currencies |

---

## Architecture

```
Marketing (Next.js)  ──┐
Portal (React/MUI)   ──┤──► NestJS Backend ──► PostgreSQL (Supabase + RLS)
Flutter Native Apps  ──┤      (OpenAPI)           395 tables
PWA Fallback         ──┘                          69 edge functions
```

All surfaces share one NestJS backend (canonical API boundary), one PostgreSQL database (Supabase with RLS), and one auth model (Supabase JWT).

See [Architecture Blueprint](docs/architecture/MULTI_SURFACE_BLUEPRINT.md) for details.

---

## Quick Start

### Prerequisites

- Node.js 20+ and pnpm 9+ (for web surfaces and backend)
- Flutter 3.x and Dart 3.x (for native apps)
- Supabase account
- Git

### Web Development

```bash
git clone https://github.com/MILTONADINA/BrightPath.git
cd BrightPath

# Install web dependencies
pnpm install

# Copy environment template
cp .env.example .env

# Start portal dev server (localhost:8080)
pnpm --filter portal dev

# Start marketing dev server (localhost:3000)
pnpm --filter marketing dev

# Start backend (localhost:3000)
pnpm --filter backend dev
```

### Flutter Development

```bash
cd apps/flutter
flutter pub get
flutter run
```

### Environment Setup

Edit `.env` with your credentials:
- Supabase URL and keys
- Payment provider keys (Stripe, M-Pesa)
- SMS/Email provider credentials

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Web Portal** | React 18, TypeScript, Vite, MUI v7 |
| **Marketing Site** | Next.js (App Router), MUI v7, SSR/SSG |
| **Native Apps** | Flutter 3.x, Dart, Riverpod, Drift (SQLite), Material 3 |
| **Backend API** | NestJS, Prisma ORM, Passport JWT, OpenAPI/Swagger |
| **Database** | PostgreSQL (Supabase), Row-Level Security, 395 tables |
| **Auth** | Supabase Auth (JWT, OAuth, 2FA) |
| **Edge Functions** | Deno (Supabase Edge Functions) — payments, reports, notifications |
| **Payments** | M-Pesa, Airtel Money, MTN MoMo, Stripe |
| **Testing** | Vitest (web), Jest (backend), flutter_test (native), Playwright (E2E) |
| **Monitoring** | Sentry, Grafana, Prometheus |

---

## Documentation

| Document | Description |
|----------|-------------|
| [CLAUDE.md](CLAUDE.md) | AI/contributor operating rules — read first |
| [Architecture Blueprint](docs/architecture/MULTI_SURFACE_BLUEPRINT.md) | Multi-surface architecture |
| [Native App Architecture](docs/architecture/NATIVE_APP_ARCHITECTURE.md) | Flutter app technical design |
| [ADR-001](docs/architecture/ADR/ADR-001-MULTI-SURFACE-DELIVERY.md) | Platform delivery decisions |
| [Gap Analysis](docs/architecture/GAP_ANALYSIS.md) | Current vs target state |
| [Migration Roadmap](docs/architecture/MIGRATION_ROADMAP.md) | Phased migration plan |
| [Route Classification](docs/architecture/ROUTE_CLASSIFICATION.md) | Route-to-surface mapping |
| [Surface Guardrails](docs/architecture/guardrails/SURFACE_GUARDRAILS.md) | Per-surface rules |
| [Security Spec](docs/architecture/specs/SECURITY_SPEC.md) | Helmet, rate limiting, cert pinning, MFA, error codes, data privacy |
| [API Design Spec](docs/architecture/specs/API_DESIGN_SPEC.md) | Pagination, real-time messaging, file uploads, sync protocol |
| [UX Spec](docs/architecture/specs/UX_SPEC.md) | Screen wireframes, accessibility, offline UX, data budgets |
| [Pre-Flight Checklist](docs/architecture/PREFLIGHT_CHECKLIST.md) | Mandatory quality gates per phase |
| [Technical Blueprint](BLUEPRINT.md) | Domain model and feature specifications |
| [API Reference](docs/api/OVERVIEW.md) | API conventions and endpoints |
| [Contributing](CONTRIBUTING.md) | Contribution guidelines |

---

## Testing

```bash
# Web portal tests
pnpm --filter portal test            # Unit tests (Vitest)
pnpm --filter portal test:e2e        # E2E tests (Playwright)
pnpm --filter portal lint            # ESLint
bash scripts/portal-typecheck-ratchet.sh # Real portal + E2E TypeScript ratchet

# Backend tests
pnpm --filter backend test           # Jest tests

# Flutter tests
cd apps/flutter && flutter test    # Unit + widget tests
```

---

## Security

BrightPath is built with security-first principles:

- **Row-Level Security (RLS)** — database-enforced tenant isolation
- **Hierarchical RBAC** — 70+ roles with authority levels
- **Three-layer enforcement** — client guards + backend guards + RLS
- **2FA** — TOTP-based two-factor authentication
- **Audit logging** — comprehensive action logging
- **Encrypted storage** — JWT tokens in platform Keychain/Keystore (native) or encrypted localStorage (web)

Report vulnerabilities via [SECURITY.md](SECURITY.md).

---

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.

---

## Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

Read [CLAUDE.md](CLAUDE.md) for the operating rules that govern all contributions.

---

## Support

- **Email**: support@brightpath.app
- **Documentation**: [docs/](docs/)
- **Issues**: [GitHub Issues](https://github.com/MILTONADINA/BrightPath/issues)

See [SUPPORT.md](SUPPORT.md) for full support options.

---

*Built for African education*
