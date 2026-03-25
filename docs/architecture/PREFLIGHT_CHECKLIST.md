# BrightPath: Pre-Flight Quality Checklist

> Items that MUST be resolved before each phase ships to production.
> These were identified during architecture review and represent gaps
> between the current codebase and industry-standard quality.
> Date: 2026-03-20
> Status: Active — blocking items for each phase

---

## Before Phase 1 Ships (Foundation)

### Security — Non-Negotiable

| # | Item | Current State | Required State | Effort |
|---|------|--------------|---------------|--------|
| S1 | **Install and configure Helmet.js** | Not installed | `app.use(helmet())` in `main.ts` with CSP, HSTS, X-Frame-Options | 1 hour |
| S2 | **Implement rate limiting** | Zero rate limiting anywhere | `@nestjs/throttler` on all public + auth endpoints. Login: 5 attempts/15 min. Public: 60 req/min. API: 300 req/min. | 2-4 hours |
| S3 | **Implement backend CSRF validation** | Frontend sends token; backend ignores it | Middleware validates `X-CSRF-Token` on POST/PUT/PATCH/DELETE from web clients | 2-3 hours |
| S4 | **Replace regex XSS sanitization** | Custom regex (`sanitizeHtml()`) — bypassable | Use `xss` or `DOMPurify` package for robust sanitization | 2 hours |
| S5 | **Implement real MFA** | `MOCK_SECRET` placeholder | Real TOTP with `otplib` or `speakeasy`; QR code generation; backup codes | 1-2 days |
| S6 | **Add dependency scanning to CI** | No vulnerability scanning | `npm audit --audit-level=high` + Snyk/Trivy in CI pipeline | 2 hours |

### API Quality — Required for Client Generation

| # | Item | Current State | Required State | Effort |
|---|------|--------------|---------------|--------|
| A1 | **Standardize pagination on ALL list endpoints** | 30-40% paginated | Every `findMany`/list endpoint accepts `page`, `limit` (max 100), returns `{ data, meta: { page, limit, total, totalPages } }` | 2-3 days |
| A2 | **Create error code registry** | Generic HTTP status codes only | Domain error codes: `QUOTA_EXCEEDED`, `GRADE_LOCKED`, `PAYMENT_FAILED_INSUFFICIENT_FUNDS`, etc. Published in OpenAPI spec. | 1 day |
| A3 | **Add idempotency key support** | Not implemented | `X-Idempotency-Key` header on POST endpoints. Store in Redis with 24h TTL. Return cached response on duplicate. | 1-2 days |
| A4 | **Complete DTO coverage** | 35/68 controllers | 100% coverage with `@ApiProperty()` Swagger decorators | 3-5 days |

---

## Before Phase 2 Ships (Flutter MVP)

### Flutter Security

| # | Item | Current State | Required State | Effort |
|---|------|--------------|---------------|--------|
| F1 | **Certificate pinning in Dio** | Not configured | Pin API server certificate in Dio `SecurityContext`. Update on cert rotation. | 4 hours |
| F2 | **App attestation** | Not implemented | Play Integrity API (Android) + App Attest (iOS) to verify genuine app | 1-2 days |
| F3 | **Obfuscation** | Default Flutter build | `flutter build apk --obfuscate --split-debug-info=symbols/` for release builds | 1 hour |
| F4 | **Secure deep link validation** | Not specified | Validate deep link parameters before navigation. Sanitize all URL params. | 4 hours |
| F5 | **Biometric re-auth for sensitive ops** | Not specified | Require fingerprint/face for: grade submission, payment initiation, role changes | 1 day |

### Flutter UX — Must Have Before User Testing

| # | Item | Current State | Required State | Effort |
|---|------|--------------|---------------|--------|
| U1 | **Screen wireframes for all MVP screens** | No wireframes exist | Figma or equivalent with exact layout, component choices, navigation for every screen in Phase 2B/2C | 1-2 weeks (design) |
| U2 | **Motion/animation spec** | Not specified | Page transitions (Material motion), loading states, pull-to-refresh, swipe gestures documented | 2-3 days (design) |
| U3 | **Dark mode support** | Not addressed | `ThemeData` for light and dark; user preference stored locally; respect system setting | 2-3 days |
| U4 | **Accessibility audit** | No Flutter a11y testing | `Semantics` widgets on all interactive elements. Test with TalkBack (Android) + VoiceOver (iOS). | 2-3 days |
| U5 | **RTL layout for Arabic** | Not configured | `Directionality` widget; test all screens in Arabic locale | 1-2 days |
| U6 | **Error states and empty states** | Not specified | Every screen needs: loading skeleton, empty state, error state with retry. Document each. | 1-2 days |

### Offline Robustness

| # | Item | Current State | Required State | Effort |
|---|------|--------------|---------------|--------|
| O1 | **Sync queue size limit** | Unbounded | Max 200 operations. Oldest-first eviction. Warning at 150. | 4 hours |
| O2 | **Batch sync** | Process all at once | Sync in batches of 20. Progress indicator. Pause between batches. | 1 day |
| O3 | **Data retention policy** | No expiry on cached data | Cached records expire after 30 days untouched. Student roster refreshed weekly. | 4 hours |
| O4 | **SQLite migration strategy** | Not addressed | Drift schema versioning. Migration code for DB changes when app updates. | 1 day |
| O5 | **Offline duration handling** | Not addressed | If offline > 7 days, warn user. If > 30 days, require full re-sync. | 4 hours |

### Real-Time & Messaging

| # | Item | Current State | Required State | Effort |
|---|------|--------------|---------------|--------|
| R1 | **Decide real-time strategy** | No WebSocket/SSE in backend | Option A: Supabase Realtime subscriptions (recommended — already available). Option B: NestJS WebSocket gateway. Option C: Polling every 15s. **Must decide and document.** | Decision: 2 hours. Implementation: 2-5 days |
| R2 | **File upload infrastructure** | Not implemented | Supabase Storage integration. Backend endpoint for upload URL generation. Flutter `image_picker` + `file_picker`. Max size: 10MB images, 50MB documents. | 2-3 days |

### App Distribution

| # | Item | Current State | Required State | Effort |
|---|------|--------------|---------------|--------|
| D1 | **Forced update mechanism** | Not designed | `GET /app/version-check` endpoint returns `{ minimumVersion, latestVersion, updateUrl }`. Flutter checks on launch. Blocking dialog if below minimum. | 1 day |
| D2 | **Crash reporting** | Not configured for Flutter | Firebase Crashlytics or Sentry Flutter SDK. Symbol upload for obfuscated builds. | 4 hours |

---

## Before Phase 3 Ships (Expansion)

### Cross-Surface Quality

| # | Item | Current State | Required State | Effort |
|---|------|--------------|---------------|--------|
| X1 | **Cross-surface integration test scenarios** | No cross-surface tests | Document 10+ critical flows: "teacher marks attendance on Flutter → syncs → visible in web portal → parent gets push notification." Run against staging. | 3-5 days |
| X2 | **API versioning in production** | Not implemented | `/api/v1/` prefix active. Deprecation policy enforced. CI validates no breaking changes without version bump. | 1-2 days |
| X3 | **Per-surface rate limiting** | Not implemented | Different limits: native apps get burst allowance (sync queue), portal gets standard, marketing gets minimal | 1 day |

### Performance Baselines

| # | Item | Current State | Required State | Effort |
|---|------|--------------|---------------|--------|
| P1 | **Flutter performance budget** | "<3s cold start" mentioned, not measured | Automated performance test on Galaxy A03: cold start <3s, screen transition <300ms, scroll 60fps, app size <50MB | 2-3 days |
| P2 | **Web portal bundle budget** | 3MB warning limit (too high) | Initial bundle <500KB. Route chunks <200KB each. Lighthouse Performance >70. | 1-2 days |
| P3 | **API response time budget** | Not specified | p50 <200ms, p99 <1000ms for all endpoints. Monitor with Grafana. Alert on degradation. | 1 day |

---

## Checklist Usage

**For each phase:**
1. Review all items tagged to that phase
2. Mark each as Done / In Progress / Blocked
3. Phase cannot ship to production with any non-negotiable item incomplete
4. Security items (S1-S6, F1-F5) are NEVER negotiable
5. UX items (U1-U6) can be phased but U1 (wireframes) must come before Flutter coding starts

---

## Items That Are Already Correct (No Action Needed)

These are industry-standard and properly implemented:

- Three-layer auth enforcement (client → backend → RLS)
- JWT validation with Supabase strategy
- Tenant isolation with `tenant_id` on all tables + RLS
- Global validation pipe with whitelist + forbidNonWhitelisted
- Error response sanitization in production mode
- Password handling delegated to Supabase (not stored in app)
- CORS configuration with explicit origin allowlist
- Audit logging infrastructure
- Input validation with class-validator decorators (where DTOs exist)
- Encrypted token storage strategy (web: encrypted localStorage; Flutter: secure storage)
