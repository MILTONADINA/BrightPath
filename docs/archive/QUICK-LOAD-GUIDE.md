# Quick Load Guide

## One Command to Load Everything

```powershell
supabase db reset
```

That's it! This single command will:
1. Stop Supabase (if running)
2. Drop all existing tables
3. Apply the complete migration
4. Create all 206 tables, 20 enums, 189 foreign keys, 140 RLS policies, 443 indexes
5. Run seed data (if `supabase/seed.sql` exists)

## What to Expect

**During execution:**
```
Resetting local database...
Recreating database...
Initialising schema...
Applying migration 20240101000000_complete_schema.sql...
✓ Applied migration 20240101000000_complete_schema.sql
Seeding database...
```

**Time:** 2-5 minutes

**If successful:** You'll see `✓ Applied migration` message

**If errors:** Check the error message - it will tell you which line/table failed

## After Loading

1. **Verify it worked:**
   ```powershell
   supabase status
   ```

2. **Start your app:**
   ```powershell
   npm run dev
   ```

3. **Test signup:**
   - Go to http://localhost:8080
   - Try creating an account
   - Should work without errors

## If Something Goes Wrong

1. Check Supabase is running:
   ```powershell
   supabase status
   ```

2. Check Docker is running:
   ```powershell
   docker ps
   ```

3. View logs:
   ```powershell
   supabase logs
   ```

4. Try restarting:
   ```powershell
   supabase stop
   supabase start
   supabase db reset
   ```

## Ready? Run This:

```powershell
supabase db reset
```

Good luck! 🚀

