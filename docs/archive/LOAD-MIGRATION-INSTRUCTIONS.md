# Loading Migration - Step by Step Instructions

**Date:** 2025-11-30
**Migration File:** `supabase/migrations/20240101000000_complete_schema.sql`

## Prerequisites

1. ✅ Supabase CLI installed
2. ✅ Docker running
3. ✅ Supabase project initialized (`supabase init` already done)
4. ✅ Migration file ready at `supabase/migrations/20240101000000_complete_schema.sql`

## Step 1: Stop Supabase (if running)

```powershell
supabase stop
```

This ensures a clean state before applying the migration.

## Step 2: Reset Database and Apply Migration

```powershell
supabase db reset
```

This command will:
- Drop all existing tables
- Recreate the database
- Apply all migrations in `supabase/migrations/`
- Run seed data from `supabase/seed.sql` (if exists)

**Expected output:**
```
Resetting local database...
Recreating database...
Initialising schema...
Applying migration 20240101000000_complete_schema.sql...
✓ Applied migration 20240101000000_complete_schema.sql
Seeding database...
```

**Time estimate:** 2-5 minutes (depending on your system)

## Step 3: Verify Migration Applied

### Check Supabase Status

```powershell
supabase status
```

Should show all services running:
- ✅ API URL: http://127.0.0.1:54321
- ✅ Database URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres

### Verify Tables Created

Connect to the database and check:

```powershell
# Using psql (if available)
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "\dt" | Select-String "public" | Measure-Object -Line

# Or use Supabase Studio
# Open: http://127.0.0.1:54323
```

Expected: **206 tables** should be listed

### Verify Enums Created

```powershell
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "\dT+" | Select-String "public" | Measure-Object -Line
```

Expected: **20 enums** should be listed

### Verify Functions Created

```powershell
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "\df public.*" | Select-String "handle_new_user|initialize_tenant_for_signup|update_updated_at_column"
```

Expected: All 3 functions should be listed

## Step 4: Test Signup Flow

1. Start the dev server:
   ```powershell
   npm run dev
   ```

2. Open browser: http://localhost:8080

3. Navigate to signup page

4. Create a test account:
   - School Name: "Test School"
   - Full Name: "Test Admin"
   - Email: "test@example.com"
   - Password: (any secure password)

5. Verify:
   - ✅ Signup succeeds
   - ✅ Tenant created
   - ✅ School created
   - ✅ Profile created
   - ✅ User role created (owner)

## Troubleshooting

### Issue: Migration fails with syntax error

**Solution:**
- Check the error message for the specific line
- Verify the migration file is complete
- Check for any SQL syntax issues

### Issue: Foreign key constraint errors

**Solution:**
- This might indicate table ordering issues
- Check that `tenants` is created before `profiles`
- Verify all referenced tables exist

### Issue: Enum type errors

**Solution:**
- Verify all 20 enums are created before tables
- Check enum names match exactly

### Issue: RLS policy errors

**Solution:**
- Policies are created after tables
- Check that referenced tables exist
- Verify `auth.uid()` function is available

### Issue: Container/Service errors

**Solution:**
```powershell
# Stop and restart
supabase stop
supabase start

# If still failing, check Docker
docker ps
docker logs supabase_db_BrightPath
```

## What Gets Created

After successful migration:

- **206 Tables** - All database tables
- **20 Enums** - All enum types
- **189 Foreign Keys** - Relationship constraints
- **140 RLS Policies** - Security policies
- **443 Indexes** - Performance indexes
- **9 Unique Constraints** - Data uniqueness
- **8 Check Constraints** - Data validation
- **115 Triggers** - Automatic updates
- **3 Functions** - Core functions

## Next Steps After Migration

1. ✅ Verify all tables exist
2. ✅ Test signup flow
3. ✅ Create test users for different roles
4. ✅ Test critical flows (attendance, grades, payments)
5. ✅ Verify offline functionality

## Quick Reference Commands

```powershell
# Reset database (applies all migrations)
supabase db reset

# Check status
supabase status

# View logs
supabase logs

# Start Supabase
supabase start

# Stop Supabase
supabase stop

# Connect to database
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

## Success Indicators

✅ Migration completes without errors
✅ All 206 tables visible in Supabase Studio
✅ Signup flow works
✅ No console errors in browser
✅ Database queries return data

Good luck! 🚀

