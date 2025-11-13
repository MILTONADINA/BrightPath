# BrightPath School Management System - Database Guide

## Schema Migrations

All database schema changes are managed through migration files located in the `supabase/migrations/` directory.

### Migration Naming Convention

To ensure clarity and maintain a clean audit trail, all new migration files **must** follow a descriptive naming convention.

**Format:** `YYYYMMDDHHMMSS_descriptive_name.sql`

- **`YYYYMMDDHHMMSS`**: A timestamp representing when the migration was created.
- **`descriptive_name`**: A short, snake_case description of the change being made.

**Examples:**

- `20251115103000_create_student_profiles_table.sql`
- `20251116140000_add_rls_to_student_profiles.sql`
- `20251117090000_create_generate_receipt_number_function.sql`

This convention makes it easy to understand the purpose of each migration at a glance and to track the evolution of the database schema over time.
