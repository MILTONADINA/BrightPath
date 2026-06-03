# Frontend Decisions

> **ARCHIVED** — This document reflects decisions made before the UI migration to MUI (March 2026). For current architecture decisions, see `docs/MIGRATION_UI_MUI.md` and `CLAUDE.md` Rule 1 (MUI-only).

> Last Updated: 2026-01-17

## Architecture Decisions

### 1. API Layer Pattern
**Decision**: All data fetching must go through `@/lib/api` or typed hooks, not direct Supabase calls in pages.

**Rationale**: 
- Separation of concerns
- Consistent error handling
- Automatic case conversion (snake_case ↔ camelCase)
- Easier to swap backend implementations

**Reference**: `@/lib/api/index.ts`, `@/lib/api/backendApi.ts`

### 2. RBAC Implementation
**Decision**: Use `useCapabilities` hook + `ROLE_CAPABILITIES` constant for route/feature/action guards.

**Rationale**:
- Single source of truth for role permissions
- Consistent across navigation and route guards
- Entitlement-aware (plan gating)

**Reference**: `@/hooks/useCapabilities.ts`

### 3. Component Library
**Decision**: Use shadcn/ui primitives in `components/ui/`, with custom shared components in `components/shared/`.

**Rationale**:
- Unstyled primitives allow design flexibility
- Shared components enforce consistency
- Tailwind 4 for styling

### 4. Form Handling
**Decision**: Use react-hook-form + Zod for all forms.

**Rationale**:
- Type-safe validation
- Consistent error handling
- Performance (uncontrolled inputs)

### 5. State Management
**Decision**: TanStack Query for server state, React Context for auth/theme.

**Rationale**:
- No Redux needed for this app
- Query caching handles most server state
- Context for truly global state only
