# ADR-001: Multi-Surface Platform Delivery Strategy

> **Document ID:** BP-ADR-001
> **Version:** 3.0-controlled-restatement
> **Status:** Accepted decision lineage; the core four-surface/Flutter-native
> decision was accepted on 2026-03-20. Later security, session, release-profile
> and contract refinements are governed by their cited ADRs/specifications.
> **Content date:** 2026-09-04
> **Exact-byte approval receipt:** PENDING for this controlled restatement; this
> does not erase the accepted underlying decision or pretend later bytes were
> approved in March.
> **Decision Makers:** Architecture Lead
> **Supersedes:** Original ADR-001 (Capacitor-based approach)
> **Partially superseded by:** [ADR-005](ADR-005-WEB-SESSION-BFF.md) for the
> portal/PWA session boundary. Flutter's direct Supabase Auth + secure native
> token storage remains unchanged.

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

**Decision:** Build truly native iOS and Android phone apps using **Flutter**.
Desktop users are served by the React/MUI portal and its supplemental PWA.

**This replaces the original Capacitor decision.**

#### Alternatives Evaluated

| Option | Pros | Cons | Verdict |
|--------|------|------|---------|
| **A. Flutter** | Native-rendered iOS/Android UI from one mobile codebase; Material 3; mature SQLite/offline and device-integration packages; Dart type safety and hot reload | Separate codebase from React web; team needs Dart skills; cannot reuse MUI components; requires Dart API client | **Selected** |
| **B. Capacitor (WebView)** | Zero UI rewrite; same React/MUI code | Not truly native; WebView performance ceiling on low-end devices; CSS rendering overhead; no native nav transitions; users feel the difference | **Rejected** — fails "native means native" requirement |
| **C. React Native** | Native UI; React/TS skills transfer | Cannot use MUI; needs a distinct native component system and offline/device architecture | **Rejected** — would still require a separate native product, without outweighing the selected Flutter stack |
| **D. Kotlin Multiplatform** | Shared Kotlin domain code with platform-native integration | Requires a different team/tooling model and greater platform-specific UI ownership | **Rejected** — does not fit the selected delivery/team model |
| **E. Separate native per platform** | Maximum per-platform control | Two application codebases and duplicated feature/evidence work | **Rejected** — disproportionate to the current team and release profile |

#### Why Flutter Wins for BrightPath

1. **Native-rendered product surface.** Flutter does not ship the React portal
   inside a WebView. Performance, memory, startup, battery and offline behavior
   are release requirements measured on the representative low-end-device
   matrix; framework selection alone is not evidence that a target is met.

2. **One codebase for two mobile targets.** Flutter shares the iOS and Android
   product implementation while preserving native packaging and platform
   integration. Adding desktop targets is explicitly outside the product
   boundary because the portal/PWA already owns desktop use.

3. **Built-in Material Design 3.** Flutter's Material library implements the same Material Design system that MUI follows on web. Visual consistency between web (MUI) and native (Flutter Material) is achievable through shared design tokens without forcing one framework into the other's domain.

4. **Offline-first ecosystem.** Flutter has mature packages for offline-first mobile apps:
   - `drift` (the accepted type-safe SQLite persistence boundary)
   - `connectivity_plus` for network detection
   - `workmanager` for background sync
   - `flutter_secure_storage` for token storage (Keychain/Keystore)
   - `supabase_flutter` for auth integration

5. **Staffing is an operating constraint.** Dart/Flutter ownership, review and
   on-call competence must be demonstrated by the delivery team; assumed
   regional framework popularity is not a staffing plan.

6. **Separation of concerns.** The web portal and native app are different products with different UX goals. The portal is desktop-optimized, data-dense, admin-focused. The native app is mobile-optimized, action-focused, offline-first. Forcing both into the same React codebase (via Capacitor) conflated these concerns.

#### What Flutter Cannot Share With React

| Shared (via backend/contracts) | NOT Shared (platform-specific) |
|-------------------------------|-------------------------------|
| API endpoints (OpenAPI spec) | UI components (MUI vs Flutter widgets) |
| Domain types (generated) | State management (React Query vs Riverpod) |
| Operation/capability vocabulary and actor inputs (generated) | Navigation (React Router vs Flutter Navigator) |
| Validation rules (JSON Schema) | Form handling (React Hook Form vs Flutter forms) |
| Canonical identity/principal and authorization semantics | Credential intake and storage: portal/PWA BFF cookie vs Flutter Supabase Bearer in secure native storage (ADR-005) |
| Wire enum/error reason identifiers where explicitly generated | Platform integration (SW vs WorkManager) |
| Design tokens (colors, typography) | Offline sync plumbing |

User-facing localization keys and copy live in each surface's versioned locale
catalogue. The UX/content specification governs shared terminology; OpenAPI does
not own presentation text unless a particular identifier is explicitly part of
the wire contract.

#### How Contracts Are Shared

```
Backend (NestJS)
  └─► OpenAPI Spec (auto-generated from DTOs + Swagger decorators)
       ├─► TypeScript API client (for web) → packages/shared/
       └─► Dart API client (for Flutter)   → packages/dart-sdk/
```

The backend OpenAPI/wire contract is the single source of truth for generated
client transport types and operations. The approved product specification owns
user outcomes, while the signed release profile owns runtime activation; an API
shape alone grants neither product nor release authority.

### Decision 4: PWA Remains as Fallback

**Decision:** PWA capability stays but is explicitly **fallback, not primary**.

PWA is for:
- Regions where app store distribution is blocked
- Managed devices that prevent app installation
- Instant access without installation
- Supplemental web access to operational features

Each case remains available only when the exact release profile enables its
catalogue operations, data classes, offline behavior and recovery contract; this
list is rationale, not unconditional publication.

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
│       └── test/
├── packages/
│   ├── shared/             # TypeScript shared package (pnpm workspace member)
│   └── dart-sdk/           # Full generated Dart contract package
│       ├── pubspec.yaml
│       ├── lib/src/api/    # Full generated API operations
│       ├── lib/src/model/  # Full generated wire models
│       └── mobile/         # Bounded generated mobile contract package
│           ├── pubspec.yaml
│           └── lib/src/    # Actual path dependency consumed by Flutter
├── backend/                # NestJS (pnpm workspace member)
├── supabase/
├── pnpm-workspace.yaml     # Web workspace (does NOT include flutter/)
└── CLAUDE.md
```

---

## Consequences

### Positive
- Native app quality on both target mobile platforms
- No WebView performance ceiling
- Clean separation between web admin and native operational experiences
- Flutter's hot reload enables fast mobile development
- One backend wire contract supplies generated client operations for all surfaces;
  product outcomes and profile activation remain separate approved contracts

### Negative
- Two UI codebases (React/MUI for web, Flutter for native) — more total code
- Team needs Dart/Flutter skills in addition to React/TypeScript
- Cannot directly reuse React components in native app
- API contract documentation (OpenAPI) becomes critical — must be maintained

### Risks
- Dart/Flutter ownership may be scarce — mitigated only by a named staffing,
  review, training and on-call plan before release
- Keeping two API clients in sync requires discipline — mitigated by code generation from OpenAPI spec
- Initial development time is longer than Capacitor — justified by superior product quality

---

## Decision Record

| Surface | Delivery | Framework | UI System | Location |
|---------|----------|-----------|-----------|----------|
| Marketing | Next.js SSR/SSG | React + MUI | MUI v7 | `apps/marketing/` |
| Admin Portal | Vite SPA | React 18 + MUI v7 | MUI v7 | `apps/portal/` |
| Native Apps (Mobile) | Flutter | Dart + Flutter | Material 3 / Cupertino | `apps/flutter/` |
| PWA Fallback | Service Worker | React + MUI | MUI v7 | `apps/portal/` |
| Backend API | Vercel serverless | NestJS | N/A | `backend/` |
| Shared (Web) | pnpm package | TypeScript | N/A | `packages/shared/` |
| Shared (Native) | pub package | Dart | N/A | `packages/dart-sdk/` |

---

## Amendment — Mobile-Only Flutter Targets (2026-07-27)

**Status:** Accepted and incorporated into Decision 3 and the decision record
above. Git history preserves the former desktop scope; the active ADR no longer
mixes superseded and current decisions in one normative view.

**Decision:** BrightPath's Flutter app targets iOS and Android phones only. The Windows and macOS Flutter targets are dropped. The existing React + MUI web portal and its PWA mode serve desktop users.

**Rationale:** Maintaining Flutter desktop builds duplicates the established desktop-optimized portal/PWA without adding product value, while increasing platform code, CI, release, QA, and support costs. Native investment remains focused on phone workflows where offline operation, device integration, and an installable native UX matter.

**Consequences:**
- Remove the Windows and macOS Flutter platform projects and their build workflows and release artifacts.
- Keep all Flutter analysis, test, security, and build gates that apply to Android or iOS.
- The platform still has four delivery surfaces: marketing website, web admin portal, iOS/Android native mobile apps, and PWA fallback.
