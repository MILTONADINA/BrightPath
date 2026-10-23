# Contributing to BrightPath

Thank you for your interest in contributing to BrightPath! This document provides guidelines for contributing to our multi-surface education platform.

> **Read [CLAUDE.md](CLAUDE.md) first** — it contains the non-negotiable operating rules for all contributions.

## Code of Conduct

We are committed to providing a welcoming and inclusive environment. Please be respectful of all contributors.

---

## Understanding the Platform

BrightPath has **four delivery surfaces**. Before contributing, understand which surface your work targets:

| Surface | Tech | Location | UI Framework |
|---------|------|----------|-------------|
| Marketing Website | Next.js (SSR/SSG) | `apps/marketing/` | MUI v7 |
| Web Admin Portal | React 18 + Vite | `apps/portal/` | MUI v7 |
| Native Product Apps | Flutter (Dart) | `apps/flutter/` | Material 3 / Cupertino |
| Backend API | NestJS | `backend/` | N/A |

**Key rule:** Web surfaces use MUI. Native apps use Flutter widgets. Never mix them.

---

## How to Contribute

### Reporting Bugs

1. Check if the bug has already been reported in [Issues](https://github.com/MILTONADINA/BrightPath/issues)
2. Create a new issue with:
   - Clear, descriptive title
   - **Which surface** the bug affects (portal, native app, marketing, backend)
   - Steps to reproduce
   - Expected vs actual behavior
   - Screenshots if applicable
   - Environment details (OS, browser/device, version)

### Suggesting Features

1. Check existing [feature requests](https://github.com/MILTONADINA/BrightPath/issues?q=label%3Aenhancement)
2. Create a new issue with `enhancement` label
3. Specify **which surface** should own the feature
4. Explain why it would be valuable to African schools

### Pull Requests

1. **Use the canonical repository**: BrightPath is private and fork pull
   requests are intentionally disabled. An authorized contributor clones the
   canonical repository and pushes only a short-lived work branch.
2. **Branch from `dev`** using `feature/<name>`; `feature/*` is the only
   short-lived human branch namespace (`fix/*`, `chore/*`, `release/*` and
   `hotfix/*` are retired and rejected by the PR contract)
3. **Specify first**: identify the applicable clause in
   `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`; add a general,
   falsifiable clause before or in the same commit when the requirement is new
4. **Make changes** following the surface-specific guidelines below
5. **Test and mutation-prove** the affected clause with the canonical local-gate
   workflow/job/step. Commit the completed spec/test state and capture RED;
   commit only the implementation mutation and capture GREEN; then make one
   attestation-only commit containing `.github/brightpath-pr-contract.json`.
   The exact `brightpath-conformance/v3` manifest binds clause grammar, a
   substantive change summary, the default-root workflow/command, the complete
   unchanged tracked-tree closure, immutable classified gate inputs, exact mutation bytes,
   current-PR run/check-suite/App associations, and deterministic RED/GREEN log
   fingerprints. It also carries one exact per-clause requirement → acceptance
   criterion → decision → changed boundary → evidence → production signal →
   recovery chain; any `N/A` needs a reason and canonical approver record.
   PR-body prose and copied exit claims are not evidence
6. **Commit** using [Conventional Commits](https://www.conventionalcommits.org/)
7. **Push and open a PR to `dev`**. An urgent production fix is
   also a `feature/*` branch from `dev`: merge it to `dev`, then promote it at
   once. Production promotion is a separate `dev` → `main` pull request after
   release gates pass; only `dev` may target `main`. Use squash/rebase for short-lived work, but use a merge
   commit for `dev` → `main` and the immediate `main` → `dev` reconciliation so
   both exact protected-branch parents survive. These protected-head transitions
   use the pinned-actor machine route; do not add a direct attestation commit to
   `dev` or `main`.

`main` and `dev` are persistent protected branches. Feature branches are
short-lived; do not push directly to either protected branch. Dependabot updates also target `dev` through its pinned bot,
GitHub/web-flow signature provenance, ancestry, ecosystem-file allowlist, and
same-action structured `uses:`-only workflow path. Root workflow/checker changes
use the signed, content-addressed, issue-recorded dry-run/CAS maintenance tool;
they never self-authorize in a PR. See
[Branching Strategy](docs/ops/BRANCHING_STRATEGY.md).

Commit prefixes: `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `test:`, `chore:`

---

## Surface-Specific Guidelines

### Web Portal Contributions (`apps/portal/`)

- Use **MUI v7** components exclusively — no Tailwind, shadcn, or Radix
- Use `sx` prop or `styled()` for styling
- Route data through the backend API client (`@brightpath/shared/api`)
- Use `lazyWithRetry()` for route-level code splitting
- Add RBAC guards (`ProtectedRoute` + `RBACRoute`) to new routes

```typescript
// Good — MUI component with sx prop
<Card sx={{ p: 2, borderRadius: 2 }}>
  <Typography variant="h6">{title}</Typography>
</Card>

// Bad — Tailwind or hardcoded styles
<div className="p-4 rounded-lg" style={{ color: '#333' }}>
```

### Native App Contributions (`apps/flutter/`)

- Use **Flutter Material 3** or Cupertino widgets
- Use **Riverpod** for state management
- Use **Drift** (SQLite) for offline storage — NOT SharedPreferences for structured data
- Import types and API client from `packages/dart-sdk/`
- All daily-use screens must work offline
- Test on low-end Android (target: Samsung Galaxy A03, 2GB RAM)

```dart
// Good — Riverpod provider with offline support
final attendanceProvider = FutureProvider.family<List<Attendance>, String>(
  (ref, classId) async {
    final repo = ref.watch(attendanceRepositoryProvider);
    return repo.getForClass(classId); // Returns cached data if offline
  },
);

// Bad — Direct HTTP call with no offline handling
final data = await http.get('https://brightpath-backend-delta.vercel.app/attendance');
```

### Marketing Site Contributions (`apps/marketing/`)

- Use **Next.js App Router** with SSR or SSG
- Use **MUI v7** with `@mui/material-nextjs`
- Every page must have proper SEO (meta tags, Open Graph, structured data)
- Keep JS bundle minimal (< 200KB per page)
- No authentication logic — redirect to portal for login

### Backend Contributions (`backend/`)

- Add **DTO validation** (class-validator) to every new endpoint
- Add **`@ApiProperty()` Swagger decorators** to all DTOs — this generates the OpenAPI spec that Flutter and web clients depend on
- Add the project **canonical authentication boundary + `RolesGuard`** to every
  non-public endpoint. The currently implemented Bearer branch is named
  `SupabaseGuard`; do not bake a JWT-only assumption into controllers because
  ADR-005 requires the same controller boundary to accept the portal BFF
  principal and reject cookie-plus-Bearer ambiguity.
- Scope all queries by **`tenant_id`**
- All database changes go through **`supabase/migrations/`** only
- Never expose Supabase credentials to clients

```typescript
// Good — DTO with Swagger decorator and validation
export class CreateStudentDto {
  @ApiProperty({ description: 'Student full name' })
  @IsString()
  @IsNotEmpty()
  fullName: string;

  // tenant_id is derived from the server-validated principal, never this DTO
}
```

---

## Code Style

### TypeScript (Web + Backend)

- Strict mode enabled
- Proper type annotations — avoid `any`
- Components: PascalCase files (`StudentCard.tsx`)
- Hooks: `use` prefix, camelCase (`useStudent.ts`)
- Services: camelCase, `.service.ts` suffix
- DTOs: PascalCase, `.dto.ts` suffix

### Dart (Flutter)

- Follow [Effective Dart](https://dart.dev/effective-dart) style guide
- Use `analysis_options.yaml` with strict lint rules
- Screens: snake_case files (`mark_attendance_screen.dart`)
- Providers: snake_case with `_provider` suffix (`attendance_provider.dart`)
- Models: snake_case (`attendance_models.dart`)

### File Organization

- One component/widget per file
- Group by feature, not by type
- Use index files for clean imports

---

## Testing

### Before Submitting a PR

```bash
# Web portal
npm test && npm run lint && bash scripts/portal-typecheck-ratchet.sh

# Backend
cd backend && npm test

# Flutter
cd apps/flutter && flutter test && flutter analyze
```

### PR Checklist

- [ ] Code follows surface-specific style guidelines
- [ ] Tests added and passing
- [ ] Documentation updated
- [ ] No `console.log` / `print()` statements
- [ ] No hardcoded secrets
- [ ] Lint passes
- [ ] Build succeeds
- [ ] Backend changes include Swagger decorators
- [ ] Backend changes include DTO validation
- [ ] New routes specify surface ownership (portal vs native)

---

## Database Migrations

- One migration per logical change
- Use timestamp prefix: `YYYYMMDDHHMMSS_description.sql`
- Enable RLS on all new tables with tenant data
- Add `tenant_id` column to all transactional tables
- Include `ON CONFLICT` clauses for idempotency
- Never modify existing migrations

---

## African Context Guidelines

When contributing, keep in mind:

1. **Low Bandwidth** — Optimize for 2G/3G networks (especially for native app)
2. **Low-End Devices** — Target Samsung Galaxy A03 (2GB RAM, Android 10) as baseline
3. **Offline-First** — Native app features must work without internet
4. **Mobile Money** — M-Pesa, Airtel Money, MTN MoMo are primary payment methods
5. **Local Languages** — Support English, French, Swahili, Arabic, Hausa, Yoruba, Amharic
6. **SMS** — Often preferred over email in African contexts
7. **54 Countries** — Design for multi-currency, multi-timezone realities

---

## Getting Help

- Check [CLAUDE.md](CLAUDE.md) for operating rules
- Check [docs/architecture/](docs/architecture/) for architecture documents
- Ask in [Discussions](https://github.com/MILTONADINA/BrightPath/discussions)

---

## Recognition

Contributors will be listed in release notes and given credit in the application.

Thank you for helping make education technology accessible in Africa!
