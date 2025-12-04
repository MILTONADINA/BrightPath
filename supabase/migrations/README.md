# Supabase Migrations

This directory contains database migration files for local Supabase development.

## Getting Started

### Option 1: Pull from Production (Recommended)

If you have access to the production Supabase project:

```bash
# Link to your production project
supabase link --project-ref <your-project-ref>

# Pull the complete schema
supabase db pull

# This will create migration files in this directory
```

### Option 2: Fresh Local Database

For a completely fresh local database without production access:

1. Create migration files manually based on `docs/technical/DATABASE-SCHEMA.md`
2. The schema includes 146 tables with 361 RLS policies
3. Start with core tables (tenants, profiles, schools) and build up

### Migration Naming

Migrations are named with timestamps: `YYYYMMDDHHMMSS_description.sql`

Example: `20240101120000_initial_schema.sql`

## Running Migrations

Migrations are automatically applied when you run:

```bash
supabase db reset  # Resets database and applies all migrations
```

Or manually:

```bash
supabase migration up  # Apply pending migrations
```

## Seed Data

Seed data is in `supabase/seed.sql` and is automatically loaded after migrations
when using `supabase db reset`.

