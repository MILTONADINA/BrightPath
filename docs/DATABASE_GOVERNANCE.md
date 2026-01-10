# Database Governance Guide

## Overview
This document outlines the workflow for maintaining consistency between database schema and application code.

## Adding a New Table

1. **Create Migration**
   ```bash
   # Create timestamped migration file
   touch supabase/migrations/$(date +%Y%m%d%H%M%S)_add_your_table.sql
   ```

2. **Apply Locally**
   ```bash
   npm run supabase:start
   supabase db push
   ```

3. **Regenerate Types**
   ```bash
   npm run db:types
   ```

4. **Create API Layer**
   - Add functions to `src/lib/api/your-feature.ts`
   - Use proper types from generated `types.ts`

5. **Validate**
   ```bash
   npm run db:validate  # Must pass before PR merge
   ```

## Removing a Table

1. **Remove Code First**
   - Delete API functions using the table
   - Remove hooks/components referencing it

2. **Create Drop Migration**
   ```sql
   DROP TABLE IF EXISTS public.your_table CASCADE;
   ```

3. **Regenerate Types**
   ```bash
   npm run db:types
   ```

## CI Enforcement

The `schema-validation.yml` workflow:
- Runs on PRs touching `supabase/migrations/` or `src/lib/api/`
- Fails if tables in code don't exist in migrations
- Warns if `types.ts` may be outdated

## Commands Reference

| Command | Purpose |
|---------|---------|
| `npm run db:validate` | Check code/schema consistency |
| `npm run db:types` | Regenerate TypeScript types from DB |
| `npm run supabase:start` | Start local Supabase instance |

## Anti-Patterns to Avoid

1. ❌ Adding `.from('table')` calls without migration
2. ❌ Creating migration without regenerating types
3. ❌ Renaming tables in migration without updating API code
4. ❌ Using inline `any` types instead of generated types
