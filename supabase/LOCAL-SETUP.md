# Local Supabase Setup Guide

## Prerequisites

- Docker Desktop installed and running
- Supabase CLI installed (`npm install -g supabase`)

## Quick Start

1. **Start Supabase locally:**
   ```bash
   supabase start
   ```

2. **Verify services are running:**
   ```bash
   supabase status
   ```

3. **Access Supabase Studio:**
   - Open the Studio URL from `supabase status`
   - Default: http://localhost:54323

## Schema Migration

The complete schema is in `supabase/migrations/20240101000000_complete_schema.sql`:
- 206 tables
- 20 enums
- 141 RLS policies
- 433 indexes
- 18+ foreign key constraints

## Seed Data

Seed data is in `supabase/seed.sql`:
- Test tenants (3)
- Test organizations (1)
- Test schools (3)
- Plan catalog (4 plans)
- Country presets (6 countries)
- Feature flags (5)
- Academic years, terms, programs, departments, courses
- Class sections

## Testing the Setup

1. **Reset database (applies migrations and seed):**
   ```bash
   supabase db reset
   ```

2. **Check migration status:**
   ```bash
   supabase migration list
   ```

3. **Verify tables exist:**
   ```bash
   supabase db diff
   ```

## Environment Variables

After starting Supabase, update your `.env.local`:

```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<anon-key-from-supabase-status>
VITE_SUPABASE_ANON_KEY=<anon-key-from-supabase-status>
```

Get the keys from `supabase status` output.

## Common Issues

### Migration Fails
- Check Docker is running
- Ensure no other Postgres instance on port 54322
- Try `supabase stop` then `supabase start`

### Seed Data Errors
- Verify foreign key relationships
- Check that referenced IDs exist
- Review seed.sql for type mismatches

### RLS Policy Errors
- Policies require auth.users to exist
- Ensure Supabase Auth is enabled
- Check policy syntax matches Supabase format

## Next Steps

1. Create test users via Supabase Auth UI
2. Update seed.sql with actual auth user IDs
3. Run application against local Supabase
4. Test all CRUD operations

