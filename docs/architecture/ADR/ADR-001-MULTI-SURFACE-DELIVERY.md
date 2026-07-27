# ADR-001: Multi-Surface Platform Delivery Strategy

> **Status:** Accepted (Revised)
> **Date:** 2026-03-20 (Revised from initial Capacitor decision)
> **Decision Makers:** Architecture Lead
> **Supersedes:** Original ADR-001 (Capacitor-based approach)

---

## Context

BrightPath is transitioning from a single-surface PWA to a four-surface platform. This ADR decides the concrete delivery mechanism for each surface.

### Key Constraint Change
The original ADR-001 selected Capacitor (WebView wrappers). This revision reverses that decision. The product vision now requires **truly native installable apps** — not web apps packaged in native shells. WebView-based approaches create a ceiling on UX quality, performance on low-end African Android devices, and native platform integration that the product cannot accept.

---

## Decisions

### Decision 1: Marketing Website — Next.js in Monorepo

**Decision:** Separate Next.js App Router application in `apps/marketing/`.

**Unchanged from original.** SSR/SSG for SEO, MUI v7 via `@mui/material-nextjs`, shared design tokens, separate Vercel deployment.

### Decision 2: Web Admin Portal — Evolve Current SPA

**Decision:** Current React 18 + Vite + MUI SPA becomes the admin portal at `apps/portal/`.

**Unchanged from original.** Same tech, same deployment, refined with route splitting and surface-specific layouts.

### Decision 3: Native Product Apps — Flutter

**Decision:** Build truly native iOS, Android, Windows, and macOS apps using **Flutter**.

**This replaces the original Capacitor decision.**

#### Alternatives Evaluated

| Option | Pros | Cons | Verdict |
|--------|------|------|---------|
| **A. Flutter** | True native rendering; single codebase for iOS/Android/Windows/macOS; excellent low-end Android perf; built-in Material 3; strong offline packages (drift, hive); Dart is type-safe; hot reload; growing African dev community | Separate codebase from React web; team needs Dart skills; cannot reuse MUI components; requires Dart API client | **Selected** |
| **B. Capacitor (WebView)** | Zero UI rewrite; same React/MUI code | Not truly native; WebView performance ceiling on low-end devices; CSS rendering overhead; no native nav transitions; users feel the difference | **Rejected** — fails "native means native" requirement |
| **C. React Native** | True native UI; React/TS skills transfer | Cannot use MUI; need new component library; smaller ecosystem than Flutter for cross-platform; macOS/Windows support weaker; Expo adds complexity | **Rejected** — Flutter has stronger cross-platform story |
| **D. Kotlin Multiplatform** | True native UI per platform; Kotlin is modern | Very early for iOS/desktop; small ecosystem; requires per-platform UI; high maintenance cost | **Rejected** — too immature for 4-platform target |
| **E. Separate native per platform** | Best possible native UX per platform | 4 separate codebases; unsustainable for BrightPath's team size | **Rejected** — not maintainable |

#### Why Flutter Wins for BrightPath

1. **True native rendering.** Flutter compiles to native ARM code. No WebView, no JavaScript bridge. On a Samsung Galaxy A03 (2GB RAM, Mediatek Helio), Flutter renders at 60fps where WebView stutters. This matters for African markets.

2. **One codebase, four platforms.** Flutter supports iOS, Android, Windows, and macOS from a single Dart codebase. BrightPath needs all four. No other framework covers all four with production maturity.

3. **Built-in Material Design 3.** Flutter's Material library implements the same Material Design system that MUI follows on web. Visual consistency between web (MUI) and native (Flutter Material) is achievable through shared design tokens without forcing one framework into the other's domain.

4. **Offline-first ecosystem.** Flutter has mature packages for offline-first mobile apps:
   - `drift` (type-safe SQLite ORM) or `sqflite` for local storage
   - `connectivity_plus` for network detection
   - `workmanager` for background sync
   - `flutter_secure_storage` for token storage (Keychain/Keystore)
   - `supabase_flutter` for auth integration

5. **African developer ecosystem.** Flutter has strong adoption in African tech communities (Nigeria, Kenya, South Africa). Hiring is feasible.

6. **Separation of concerns.** The web portal and native app are different products with different UX goals. The portal is desktop-optimized, data-dense, admin-focused. The native app is mobile-optimized, action-focused, offline-first. Forcing both into the same React codebase (via Capacitor) conflated these concerns.

#### What Flutter Cannot Share With React

| Shared (via backend/contracts) | NOT Shared (platform-specific) |
|-------------------------------|-------------------------------|
| API endpoints (OpenAPI spec) | UI components (MUI vs Flutter widgets) |
| Domain types (generated) | State management (React Query vs Riverpod) |
| Role hierarchy (generated) | Navigation (React Router vs Flutter Navigator) |
| Validation rules (JSON Schema) | Form handling (React Hook Form vs Flutter forms) |
| Auth flow (Supabase JWT) | Storage (IndexedDB vs SQLite) |
| Localization keys | Platform integration (SW vs WorkManager) |
| Design tokens (colors, typography) | Offline sync plumbing |

#### How Contracts Are Shared

```
Backend (NestJS)
  └─► OpenAPI Spec (auto-generated from DTOs + Swagger decorators)
       ├─► TypeScript API client (for web) → packages/shared/
       └─► Dart API client (for Flutter)   → packages/dart-sdk/
```

The backend is the single source of truth. Both clients are generated or derived from the same spec.

### Decision 4: PWA Remains as Fallback

**Decision:** PWA capability stays but is explicitly **fallback, not primary**.

PWA is for:
- Regions where app store distribution is blocked
- Managed devices that prevent app installation
- Instant access without installation
- Supplemental web access to operational features

PWA is NOT:
- The primary installable experience
- A substitute for native app quality
- The recommended distribution channel

### Decision 5: Monorepo with Language Boundary

**Decision:** pnpm workspaces for web (TypeScript) packages. Flutter project lives alongside as `apps/flutter/` but is managed by Flutter/Dart tooling, not pnpm.

```
brightpath/
├── apps/
│   ├── marketing/          # Next.js (pnpm workspace member)
│   ├── portal/             # React SPA (pnpm workspace member)
│   └── flutter/            # Flutter project (managed by flutter/dart tooling)
│       ├── pubspec.yaml
│       ├── lib/
│       ├── android/
│       ├── ios/
│       ├── windows/
│       ├── macos/
│       └── test/
├── packages/
│   ├── shared/             # TypeScript shared package (pnpm workspace member)
│   └── dart-sdk/           # Dart shared package (pub dependency of flutter app)
│       ├── pubspec.yaml
│       └── lib/
│           ├── api/        # Generated API client
│           ├── models/     # Generated domain types
│           ├── roles/      # Role hierarchy
│           └── validation/ # Validation rules
├── backend/                # NestJS (pnpm workspace member)
├── supabase/
├── pnpm-workspace.yaml     # Web workspace (does NOT include flutter/)
└── CLAUDE.md
```

---

## Consequences

### Positive
- Native app quality on all target platforms
- No WebView performance ceiling
- Clean separation between web admin and native operational experiences
- Flutter's hot reload enables fast mobile development
- Backend remains the single source of truth for all surfaces

### Negative
- Two UI codebases (React/MUI for web, Flutter for native) — more total code
- Team needs Dart/Flutter skills in addition to React/TypeScript
- Cannot directly reuse React components in native app
- API contract documentation (OpenAPI) becomes critical — must be maintained

### Risks
- Flutter desktop (Windows/macOS) is less mature than mobile — mitigated by phasing desktop after mobile
- Dart developer availability may be lower in some regions — mitigated by Flutter's African community growth
- Keeping two API clients in sync requires discipline — mitigated by code generation from OpenAPI spec
- Initial development time is longer than Capacitor — justified by superior product quality

---

## Decision Record

| Surface | Delivery | Framework | UI System | Location |
|---------|----------|-----------|-----------|----------|
| Marketing | Next.js SSR/SSG | React + MUI | MUI v7 | `apps/marketing/` |
| Admin Portal | Vite SPA | React 18 + MUI v7 | MUI v7 | `apps/portal/` |
| Native Apps (Mobile) | Flutter | Dart + Flutter | Material 3 / Cupertino | `apps/flutter/` |
| Native Apps (Desktop) | Flutter (Phase 3) | Dart + Flutter | Material 3 | `apps/flutter/` |
| PWA Fallback | Service Worker | React + MUI | MUI v7 | `apps/portal/` |
| Backend API | Docker | NestJS | N/A | `backend/` |
| Shared (Web) | pnpm package | TypeScript | N/A | `packages/shared/` |
| Shared (Native) | pub package | Dart | N/A | `packages/dart-sdk/` |

---

## Amendment — Mobile-Only Flutter Targets (2026-07-27)

**Status:** Accepted. This amendment supersedes only Decision 3's Windows/macOS scope and the related desktop entries above; the original text remains as the historical decision record.

**Decision:** BrightPath's Flutter app targets iOS and Android phones only. The Windows and macOS Flutter targets are dropped. The existing React + MUI web portal and its PWA mode serve desktop users.

**Rationale:** Maintaining Flutter desktop builds duplicates the established desktop-optimized portal/PWA without adding product value, while increasing platform code, CI, release, QA, and support costs. Native investment remains focused on phone workflows where offline operation, device integration, and an installable native UX matter.

**Consequences:**
- Remove the Windows and macOS Flutter platform projects and their build workflows and release artifacts.
- Keep all Flutter analysis, test, security, and build gates that apply to Android or iOS.
- Treat the earlier “one codebase, four platforms,” Phase 3 desktop, and “Native Apps (Desktop)” entries as superseded historical context.
- The platform still has four delivery surfaces: marketing website, web admin portal, iOS/Android native mobile apps, and PWA fallback.
