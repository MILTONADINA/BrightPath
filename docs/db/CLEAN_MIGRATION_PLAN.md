# Clean Migration Plan

> **Date:** 2026-01-17  
> **Status:** ✅ Already Clean

---

## Assessment

**Good news:** This project already follows best practices. A baseline migration exists and incremental migrations are clean.

---

## Current Architecture

```
supabase/migrations/
├── 20260117000000_baseline.sql      # Full schema (415 tables)
├── 20260117000004_consolidated_policies.sql
├── 20260117000005_lint_fixes.sql
├── 20260117000006_optimized_policies.sql
└── 20260117000007_add_fk_indexes.sql
```

---

## Fresh Installation Workflow

```bash
# 1. Start local Supabase
supabase start

# 2. Apply migrations (includes baseline)
supabase db reset

# 3. Generate TypeScript types
npm run db:types

# 4. Validate alignment
npm run db:validate
```

---

## Adding New Migrations

### Option A: Prisma-First (Recommended)

```bash
# 1. Edit backend/prisma/schema.prisma
# 2. Generate migration SQL
cd backend
npx prisma migrate diff \
  --from-schema-datamodel prisma/schema.prisma \
  --to-schema-datamodel prisma/schema.prisma \
  --shadow-database-url $SHADOW_URL \
  --script > ../supabase/migrations/YYYYMMDDHHMMSS_description.sql

# 3. Apply and test
cd ..
supabase db reset
npm run db:validate
```

### Option B: SQL-First

```bash
# 1. Create migration file
touch supabase/migrations/YYYYMMDDHHMMSS_description.sql

# 2. Write SQL (follow existing conventions)
# 3. Apply and test
supabase db reset
npm run db:validate

# 4. Update Prisma schema to match
cd backend
npx prisma db pull
```

---

## Migration Naming Convention

```
YYYYMMDDHHMMSS_description.sql

Examples:
- 20260118100000_add_student_documents.sql
- 20260118100100_add_rls_student_documents.sql
```

---

## Verification Checklist

Before merging any migration:

- [ ] `npx prisma validate` passes
- [ ] `supabase db reset` succeeds
- [ ] `npm run db:types` regenerates types
- [ ] `npm run db:validate` passes
- [ ] Backend builds successfully

---

## CI Integration

Add to CI pipeline:

```yaml
- name: Validate Database Schema
  run: |
    npm run db:validate
    cd backend && npx prisma validate
```
