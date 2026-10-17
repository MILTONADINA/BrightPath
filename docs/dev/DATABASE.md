# Database Guide

## Overview

BrightPath uses PostgreSQL via Supabase with:
- Row-Level Security (RLS) for tenant isolation
- 100+ tables with comprehensive migrations
- A durable PostgreSQL event feed exposed and reauthorized through NestJS;
  clients never subscribe to business tables through Supabase Realtime

---

## Local Development

### Option 1: Supabase Cloud (Recommended)

Use your Supabase cloud project for development.

```bash
# Transitional portal Auth configuration only; these public values never
# authorize direct database/business access and leave the browser after ADR-005
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
```

### Option 2: Local Supabase

```bash
# Install Supabase CLI
npm install -g supabase

# Initialize and start
npx supabase init
npx supabase start

# This outputs local credentials
```

---

## Migrations

### Apply Migrations

```bash
# Push migrations to database
npx supabase db push

# Or generate from diff
npx supabase db diff -f new_migration
```

### Create New Migration

```bash
# Create empty migration file
npx supabase migration new migration_name
```

Migrations are in: `supabase/migrations/`

### Migration Naming

Format: `YYYYMMDDHHMMSS_description.sql`

Example: `20250101000001_create_students_table.sql`

---

## Seeding

### Development Seed Data

```bash
# Run seed script
npm run db:seed
```

Seed files: `supabase/seed.sql`

### Test Data

Test data includes:
- Demo tenant with schools
- Users for each role
- Sample students, staff, classes

---

## Schema Overview

### Core Tables

| Table | Purpose |
|-------|---------|
| `tenants` | Multi-tenant organizations |
| `schools` | Individual schools |
| `profiles` | User profiles |
| `user_roles` | Role assignments |

### Academic Tables

| Table | Purpose |
|-------|---------|
| `students` | Student records |
| `staff` | Staff records |
| `classes` | Class definitions |
| `subjects` | Subject catalog |
| `grades` | Student grades |
| `attendance_entries` | Attendance records |

### Financial Tables

| Table | Purpose |
|-------|---------|
| `invoices` | Invoice records |
| `payments` | Payment transactions |
| `fee_structures` | Fee definitions |

---

## RLS Policies

All tables have Row-Level Security:

```sql
-- Example policy
CREATE POLICY tenant_isolation ON students
FOR ALL TO authenticated
USING (tenant_id IN (SELECT get_user_tenant_ids()));
```

RLS ensures users only access their tenant's data.

---

## Backup & Restore

### Backup

```bash
# Export schema and data
pg_dump $DATABASE_URL > backup.sql

# Supabase dashboard also has backups
```

### Restore

```bash
# Restore from backup
psql $DATABASE_URL < backup.sql
```

---

## Troubleshooting

### Migration Failed

1. Check migration syntax
2. Verify table dependencies
3. Check RLS policies

### RLS Blocking Access

1. Verify user has correct role
2. Check tenant_id in profiles
3. Test with platform_admin role

See [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for more.
