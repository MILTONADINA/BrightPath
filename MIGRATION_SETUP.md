# Automatic Migration Setup Guide

## 🚀 Quick Setup (5 minutes)

### Step 1: Get Your Supabase Credentials

1. **Access Token (for Management API)**
   - Go to https://supabase.com/dashboard
   - Click your profile → **Access Tokens**
   - Click **Generate New Token**
   - Copy the token (you'll only see it once!)

2. **Service Role Key (for direct SQL execution)**
   - Go to your project → **Settings → API**
   - Copy the **service_role** key (not the anon key)
   - ⚠️ Keep this secret! It has full database access

3. **Project ID**
   - Found in `supabase/config.toml` as `project_id = "ffvsnhehnjdgowbubxub"`
   - Or in your project URL: `https://supabase.com/dashboard/project/ffvsnhehnjdgowbubxub`

4. **Project URL**
   - Format: `https://ffvsnhehnjdgowbubxub.supabase.co`
   - Replace `ffvsnhehnjdgowbubxub` with your project ID

### Step 2: Add GitHub Secrets

1. Go to your repository on GitHub
2. Navigate to **Settings → Secrets and variables → Actions**
3. Click **New repository secret**
4. Add these secrets:

   | Secret Name | Value | Where to Find |
   |------------|-------|---------------|
   | `SUPABASE_ACCESS_TOKEN` | Your access token | Dashboard → Access Tokens |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role key | Project → Settings → API |
   | `SUPABASE_PROJECT_ID` | `ffvsnhehnjdgowbubxub` | `supabase/config.toml` |
   | `SUPABASE_URL` | `https://ffvsnhehnjdgowbubxub.supabase.co` | Your project URL |

### Step 3: Test the Setup

1. **Check migration status:**
   ```bash
   npm run db:migrate:status
   ```

2. **Test migration application locally:**
   ```bash
   export SUPABASE_ACCESS_TOKEN="your-token"
   export SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
   export SUPABASE_PROJECT_ID="ffvsnhehnjdgowbubxub"
   export SUPABASE_URL="https://ffvsnhehnjdgowbubxub.supabase.co"
   npm run db:migrate
   ```

3. **Push a test migration:**
   - Create a new migration file in `supabase/migrations/`
   - Push to `main` branch
   - Check GitHub Actions → "Apply Database Migrations" workflow

## ✅ How It Works

1. **You create a migration file** in `supabase/migrations/`
2. **You push to `main` branch**
3. **GitHub Actions automatically:**
   - Detects new migration files
   - Applies them to your Supabase database
   - Reports success/failure

## 📋 Migration Workflow

```
┌─────────────────┐
│ Create Migration│
│  File (.sql)    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Push to main   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ GitHub Actions  │
│  Detects Change │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Apply Migration │
│   to Database   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  ✅ Success or  │
│  ❌ Report Error│
└─────────────────┘
```

## 🔧 Troubleshooting

### "SUPABASE_ACCESS_TOKEN is required"
- Add the secret to GitHub Secrets
- Or set it as an environment variable locally

### "Migration API error: 401"
- Your access token is invalid or expired
- Generate a new token in Supabase Dashboard

### "Migration API error: 404"
- Management API endpoint not available
- Script will try direct SQL execution instead
- Ensure `SUPABASE_SERVICE_ROLE_KEY` is set

### "Migration already exists"
- This is normal for idempotent migrations
- The script continues with other migrations
- Check the summary at the end

## 📚 Next Steps

- Read `docs/MIGRATIONS.md` for detailed migration guidelines
- Check `scripts/apply-migrations.js` for the implementation
- Review `.github/workflows/apply-migrations.yml` for the CI workflow

---

**Status:** ✅ Ready to use after adding GitHub Secrets

