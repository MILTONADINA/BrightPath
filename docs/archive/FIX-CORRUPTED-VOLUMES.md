# Fix Corrupted Supabase Docker Volumes

## Problem
`supabase_pg_meta_BrightPath` container fails with:
```
SyntaxError: Error parsing /usr/src/app/package.json: Unexpected end of JSON input
```

This indicates a corrupted Docker volume.

## Solution

### Step 1: Stop Supabase
```powershell
supabase stop
```

### Step 2: Remove All Supabase Volumes
```powershell
# List volumes
docker volume ls --filter label=com.supabase.cli.project=BrightPath

# Remove all volumes (this will delete your local database data!)
docker volume rm $(docker volume ls -q --filter label=com.supabase.cli.project=BrightPath)
```

**⚠️ WARNING:** This will delete all local database data. You'll need to reapply migrations.

### Step 3: Remove All Containers
```powershell
docker ps -a --filter name=supabase --format "{{.Names}}" | ForEach-Object { docker rm -f $_ }
```

### Step 4: Clean Docker System (Optional but Recommended)
```powershell
docker system prune -f --volumes
```

### Step 5: Restart Supabase
```powershell
supabase start
```

Wait 2-3 minutes for all services to start.

### Step 6: Reapply Migrations
```powershell
supabase db reset
```

This will:
- Create fresh database
- Apply all migrations from `supabase/migrations/`
- Run seed data from `supabase/seed.sql`

### Step 7: Verify
```powershell
supabase status
```

Should show all services running with:
- API URL: http://127.0.0.1:54321
- Anon key: <your-anon-key>
- All services listed as running (not stopped)

### Step 8: Update .env.local
Copy the credentials from `supabase status` output to `.env.local`:

```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<from-supabase-status-output>
VITE_SUPABASE_PUBLISHABLE_KEY=<same-as-anon-key>
VITE_SUPABASE_PROJECT_ID=BrightPath
```

### Step 9: Restart Dev Server
```powershell
# Stop current dev server (Ctrl+C)
npm run dev
```

## Alternative: One-Line Fix

If you want to completely reset everything:

```powershell
supabase stop; docker volume rm $(docker volume ls -q --filter label=com.supabase.cli.project=BrightPath) 2>$null; docker system prune -f --volumes; supabase start
```

Then wait 2-3 minutes and run:
```powershell
supabase db reset
```

## Prevention

This corruption can happen due to:
- Docker Desktop crashes
- System shutdowns during volume writes
- Disk space issues
- Windows file system issues with Docker volumes

To prevent:
- Always use `supabase stop` before shutting down
- Ensure Docker Desktop has enough resources
- Keep Docker Desktop updated

