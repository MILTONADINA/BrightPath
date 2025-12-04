# Alternative Fix for pg_meta Corruption Issue

## Problem
The `supabase_pg_meta_BrightPath` container keeps failing with corrupted `package.json` even after removing volumes. This is a known issue with Docker volumes on Windows.

## Solution 1: Disable pg_meta Temporarily

If you don't need the Supabase Studio metadata features, you can disable pg_meta:

1. Edit `supabase/config.toml`
2. Find the `[studio]` section
3. Add or modify:
   ```toml
   [studio]
   enabled = false
   ```

This will skip the pg_meta container entirely.

## Solution 2: Use Docker Desktop Reset

1. Open Docker Desktop
2. Go to Settings → Troubleshoot
3. Click "Clean / Purge data"
4. This will remove ALL Docker data (not just Supabase)
5. Restart Docker Desktop
6. Run `supabase start`

## Solution 3: Manual Volume Inspection

If the volume persists, inspect it directly:

```powershell
# Find the exact volume name
docker volume ls | findstr pg_meta

# Inspect the volume
docker volume inspect <volume-name>

# Remove it specifically
docker volume rm <volume-name>
```

## Solution 4: Use WSL2 Backend (Recommended for Windows)

If you're using Hyper-V backend, switch to WSL2:

1. Open Docker Desktop
2. Settings → General
3. Check "Use WSL 2 based engine"
4. Apply & Restart
5. Restart Supabase

## Solution 5: Skip pg_meta Health Check

The pg_meta service is optional for basic functionality. You can modify the Supabase startup to ignore its health check, but this requires modifying the Supabase CLI (not recommended).

## Solution 6: Use Hosted Supabase (Temporary Workaround)

While fixing local setup:

1. Create a project on https://supabase.com
2. Link it: `supabase link --project-ref <your-project-ref>`
3. Use hosted credentials in `.env.local`

## Recommended: Try Solution 1 First

Disabling pg_meta is the quickest fix and won't affect core functionality (auth, database, REST API all work without it).

