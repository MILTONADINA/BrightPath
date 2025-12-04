# Local Setup - Complete Guide

## ✅ Migration Status: COMPLETE

The database migration has been successfully applied. All 206 tables, 20 enums, and constraints are in place.

## Current Status

### ✅ Completed
1. **Migration File**: `20240101000000_complete_schema.sql` - Error-free and tested
2. **Seed File**: `supabase/seed.sql` - Fixed and compatible with migration
3. **Database**: Migration applied successfully via `supabase db reset`

### 🔄 Next Steps: Local Link Configuration

## Step 1: Verify Supabase is Running

```powershell
supabase status
```

**Expected output:**
```
API URL: http://127.0.0.1:54321
Database URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres
Publishable key: sb_publishable_...
Secret key: sb_secret_...
```

## Step 2: Update .env.local

The `.env.local` file should contain your local Supabase credentials.

### Get Current Credentials

```powershell
supabase status
```

Copy the values from the output.

### Create/Update .env.local

```powershell
# Run the update script
.\scripts\update-env-local.ps1
```

Or manually create `.env.local`:

```env
# Local Supabase Configuration
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<from-supabase-status>
VITE_SUPABASE_PUBLISHABLE_KEY=<from-supabase-status>
VITE_SUPABASE_PROJECT_ID=BrightPath

# Service Role Key (for admin operations, never expose to frontend)
SUPABASE_SERVICE_ROLE_KEY=<from-supabase-status>

# Application Configuration
VITE_APP_ENV=development
VITE_APP_NAME=BrightPath
VITE_ENABLE_PWA=true
VITE_API_BASE_URL=http://localhost:8080

# Storage Encryption (generate a secure key for production)
VITE_STORAGE_ENCRYPTION_KEY=dGVzdC1lbmNyeXB0aW9uLWtleS1mb3ItbG9jYWwtZGV2LTEyMzQ1Njc4OTA=
```

## Step 3: Verify Connection

### Test Supabase Connection

```powershell
# Test auth endpoint
curl http://127.0.0.1:54321/auth/v1/health
```

Should return HTTP 200.

### Test from Browser Console

1. Start dev server: `npm run dev`
2. Open browser: http://localhost:8080
3. Open DevTools Console
4. Run:
```javascript
fetch('http://127.0.0.1:54321/auth/v1/health')
  .then(r => console.log('✅ Auth connected:', r.status))
  .catch(e => console.error('❌ Auth error:', e))
```

## Step 4: Test Signup Flow

1. Navigate to signup page
2. Fill in the form
3. Submit
4. Check console for errors
5. Verify user created in Supabase Studio: http://127.0.0.1:54323

## Troubleshooting

### Issue: "Working offline" message

**Cause:** `.env.local` not configured or dev server not restarted

**Fix:**
1. Verify `.env.local` exists and has correct values
2. Restart dev server: `npm run dev`
3. Clear browser cache

### Issue: Connection refused

**Cause:** Supabase not running

**Fix:**
```powershell
supabase start
```

### Issue: Migration not applied

**Cause:** Database reset needed

**Fix:**
```powershell
supabase db reset
```

## Verification Checklist

- [ ] Supabase running (`supabase status` shows all services)
- [ ] `.env.local` file exists with correct values
- [ ] Dev server restarted after `.env.local` changes
- [ ] Auth endpoint accessible (HTTP 200)
- [ ] Signup form works without errors
- [ ] Users can be created successfully

## Quick Commands Reference

```powershell
# Start Supabase
supabase start

# Check status
supabase status

# Reset database (apply migrations + seed)
supabase db reset

# Update .env.local
.\scripts\update-env-local.ps1

# Start dev server
npm run dev

# Open Supabase Studio
start http://127.0.0.1:54323
```

## Next: Manual QA Testing

Once local setup is complete, proceed with:
1. Manual QA testing (Phase 4)
2. Test all role flows
3. Test offline/PWA features
4. Document any issues found
