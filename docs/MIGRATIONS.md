# Database Migrations - Automatic Application

This project uses **automatic database migrations** that are applied via GitHub Actions when migrations are pushed to the `main` branch.

## How It Works

1. **Create Migration Files**
   - Add new `.sql` files to `supabase/migrations/`
   - Follow naming convention: `YYYYMMDDHHMMSS_descriptive_name.sql`

2. **Automatic Application**
   - When you push to `main`, GitHub Actions automatically applies all migrations
   - Migrations are applied in alphabetical order
   - Failed migrations stop the workflow and create a GitHub issue

3. **Manual Application** (if needed)
   ```bash
   npm run db:migrate
   ```

## Setup

### 1. Get Supabase Access Token

1. Go to https://supabase.com/dashboard
2. Navigate to **Settings → API**
3. Copy your **Access Token** (not the anon key)
4. Add it to GitHub Secrets:
   - Go to your repository → Settings → Secrets and variables → Actions
   - Add secret: `SUPABASE_ACCESS_TOKEN`
   - Add secret: `SUPABASE_PROJECT_ID` (optional, reads from config.toml)

### 2. Verify Setup

Check migration status:
```bash
npm run db:migrate:status
```

## Migration Guidelines

### Naming Convention
- Format: `YYYYMMDDHHMMSS_descriptive_name.sql`
- Example: `20250116120000_add_institution_level_enum.sql`

### Best Practices

1. **Idempotent Migrations**
   ```sql
   -- ✅ Good: Idempotent
   DO $$
   BEGIN
     IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'institution_level') THEN
       CREATE TYPE institution_level AS ENUM ('primary', 'secondary');
     END IF;
   END $$;

   -- ❌ Bad: Not idempotent
   CREATE TYPE institution_level AS ENUM ('primary', 'secondary');
   ```

2. **Use Transactions**
   ```sql
   BEGIN;
   -- Your migration SQL
   COMMIT;
   ```

3. **Add Verification**
   ```sql
   DO $$
   BEGIN
     RAISE NOTICE '✓ Migration applied successfully';
   END $$;
   ```

4. **Test Locally First**
   - Test migrations in a local Supabase instance before pushing
   - Use Supabase CLI: `supabase db reset` and `supabase db push`

## Troubleshooting

### Migration Fails in CI

1. **Check GitHub Actions logs**
   - Go to Actions tab → Latest workflow run
   - Check the "Apply migrations" step

2. **Common Issues**
   - Missing `SUPABASE_ACCESS_TOKEN` secret
   - Migration syntax error
   - Permission denied (check token permissions)
   - Migration already applied (idempotent migrations handle this)

3. **Manual Fix**
   - Apply migration manually via Supabase Dashboard → SQL Editor
   - Or run locally: `npm run db:migrate`

### Migration Already Applied

If a migration fails with "already exists" error:
- This is normal for idempotent migrations
- The script continues with other migrations
- Check the summary at the end

### Access Token Issues

If you get authentication errors:
1. Verify token in Supabase Dashboard → Settings → API
2. Ensure token has "Project Admin" or "Database Admin" permissions
3. Regenerate token if needed
4. Update GitHub Secret

## Manual Migration Application

If automatic migrations fail, you can apply manually:

### Option 1: Using Script
```bash
export SUPABASE_ACCESS_TOKEN="your-token"
export SUPABASE_PROJECT_ID="your-project-id"  # Optional
npm run db:migrate
```

### Option 2: Using Supabase Dashboard
1. Go to Supabase Dashboard → SQL Editor
2. Copy migration SQL
3. Paste and run

### Option 3: Using Supabase CLI
```bash
# Install Supabase CLI
npm install -g supabase

# Link to project
supabase link --project-ref your-project-id

# Apply migrations
supabase db push
```

## Migration Files

- **Location:** `supabase/migrations/`
- **Format:** `.sql` files
- **Order:** Applied alphabetically
- **Manual Fix Files:** Files with `FIX_` or `NOW` in name are skipped (use for one-time fixes)

## Related Files

- `scripts/apply-migrations.js` - Migration application script
- `scripts/check-migration-status.js` - Check migration status
- `.github/workflows/apply-migrations.yml` - GitHub Actions workflow
- `supabase/config.toml` - Supabase project configuration

---

**Last Updated:** 2025-01-16

