# BrightPath Development Rules

> Enforced during all development. Referenced by Claude Code and Cursor.
> Violations will be caught in build, lint, or review.

## Code Rules

1. Every new/modified backend endpoint MUST have a DTO with `@ApiProperty()` decorators
2. Every new/modified backend endpoint MUST have `@ApiTags`, `@ApiOperation`, `@ApiResponse`
3. No new Tailwind classes in any file — use MUI `sx` prop or `styled()` only
4. No new `supabase.from()` calls in frontend — use `backendApi` from `src/lib/api/backend-api-client.ts`
5. No Prisma types in controller `@Body()` parameters — use class-based DTOs with `class-validator`
6. All DTOs must have `class-validator` decorators (`@IsString`, `@IsUUID`, etc.) — not just TypeScript types

## Verification Rules

7. Every batch must pass before committing: `npm run build`, `npm test`, `npm run lint`
8. Backend changes must also pass: `cd backend && npm run build && npm test`
9. Commit after each batch with message format: `batch X.Y: <description>`

## Architecture Rules

10. NestJS backend is the canonical API boundary — all client data access goes through it
11. `supabase.auth.*` calls are allowed in frontend — `supabase.from()` is not
12. Do not edit auto-generated files: `supabase/types.ts`, `supabase/client.ts`, `supabase/config.toml`
13. All database changes go through `supabase/migrations/` only
14. MUI v7 is the sole web UI framework — no shadcn, no Radix
15. Flutter native apps use Material 3 / Cupertino — not MUI

## Tracking Rules

16. Update `docs/architecture/PREFLIGHT_CHECKLIST.md` status after completing each batch
17. The batch-sequence era is complete (phases 1-19 done). For current tracking use the active audit registers — `docs/audit/VERIFICATION.md` (canonical verification battery), `docs/STACK_GAPS.md`, and `docs/TECH_DEBT.md`.
