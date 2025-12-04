# Supabase Auth Service Troubleshooting Guide

## Current Issue
Supabase auth service is not responding - `ERR_CONNECTION_REFUSED` to `http://127.0.0.1:54321/auth/v1/signup`

## Diagnostic Steps

### 1. Check Supabase Status
```powershell
supabase status
```

**Expected Output:**
```
         API URL: http://127.0.0.1:54321
      anon key: <your-anon-key>
   service_role key: <your-service-role-key>
```

**If you see "Stopped services: [supabase_auth_BrightPath, supabase_rest_BrightPath, ...]"**
- Services are not running
- Continue to step 2

### 2. Check Docker Containers
```powershell
docker ps --format "{{.Names}}\t{{.Status}}" | findstr supabase
```

**Expected:** Should see containers like:
- `supabase_db_BrightPath` - Up (healthy)
- `supabase_auth_BrightPath` - Up (healthy)
- `supabase_kong_BrightPath` - Up (healthy)
- `supabase_rest_BrightPath` - Up (healthy)

**If containers are missing or stopped:**
- Continue to step 3

### 3. Restart Supabase Completely
```powershell
# Stop everything
supabase stop

# Wait a few seconds
timeout /t 5 /nobreak

# Start fresh
supabase start
```

**Wait 2-3 minutes** for all services to start. The first startup can take longer.

### 4. Check for Docker Issues
```powershell
# Check if Docker is running
docker info

# Check Docker Desktop is running (Windows)
# Look for Docker Desktop icon in system tray
```

**Common Issues:**
- Docker Desktop not running → Start Docker Desktop
- Docker daemon not accessible → Restart Docker Desktop
- Port conflicts → Check if ports 54321, 54322, 54323 are in use

### 5. Check Port Availability
```powershell
# Check if ports are in use
netstat -ano | findstr :54321
netstat -ano | findstr :54322
netstat -ano | findstr :54323
```

**If ports are in use by other processes:**
- Stop the conflicting process, OR
- Change ports in `supabase/config.toml`

### 6. Check Supabase Logs
```powershell
# Check auth service logs
docker logs supabase_auth_BrightPath --tail 50

# Check Kong (API gateway) logs
docker logs supabase_kong_BrightPath --tail 50

# Check database logs
docker logs supabase_db_BrightPath --tail 50
```

**Look for:**
- Error messages
- Connection failures
- Port binding issues
- Database initialization errors

### 7. Reset Supabase Database
If services start but auth still doesn't work:

```powershell
# Reset database (applies migrations and seeds)
supabase db reset
```

**This will:**
- Drop and recreate the database
- Apply all migrations from `supabase/migrations/`
- Run seed data from `supabase/seed.sql`

### 8. Verify Environment Variables
Check `.env.local` has correct values:

```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<from-supabase-status-output>
VITE_SUPABASE_PUBLISHABLE_KEY=<same-as-anon-key>
VITE_SUPABASE_PROJECT_ID=BrightPath
```

**To get the anon key:**
```powershell
supabase status
# Look for "anon key:" in the output
```

### 9. Test Connection Manually
```powershell
# Test auth health endpoint
Invoke-WebRequest -Uri "http://127.0.0.1:54321/auth/v1/health" -Method GET

# Test REST API
Invoke-WebRequest -Uri "http://127.0.0.1:54321/rest/v1/" -Method GET
```

**Expected:** HTTP 200 or 401 (401 is OK - means service is running but needs auth)

### 10. Windows-Specific Issues

#### Docker Desktop WSL2 Backend
If using WSL2 backend:
- Ensure WSL2 is properly configured
- Check Docker Desktop settings → General → Use WSL 2 based engine

#### Firewall/Antivirus
- Temporarily disable Windows Firewall to test
- Add Docker to antivirus exclusions
- Check if antivirus is blocking Docker containers

#### Hyper-V Conflicts
If Hyper-V is enabled:
- Ensure Docker Desktop is configured to use WSL2 (not Hyper-V)
- Check Windows Features → Hyper-V is compatible with Docker Desktop

## Quick Fix Script

Run this PowerShell script for automated troubleshooting:

```powershell
.\scripts\check-supabase.ps1
```

## Manual Fix Procedure

If automated steps don't work:

1. **Complete Clean Restart:**
   ```powershell
   supabase stop
   docker stop $(docker ps -q --filter name=supabase) 2>$null
   docker rm $(docker ps -aq --filter name=supabase) 2>$null
   supabase start
   ```

2. **Wait for Full Startup:**
   - Wait 2-3 minutes after `supabase start`
   - Check `supabase status` - all services should show as running

3. **Verify Services:**
   ```powershell
   supabase status
   # Should show:
   # - API URL: http://127.0.0.1:54321
   # - No "Stopped services" list
   ```

4. **Test Connection:**
   ```powershell
   Invoke-WebRequest -Uri "http://127.0.0.1:54321/auth/v1/health"
   ```

5. **Update .env.local:**
   - Copy API URL and anon key from `supabase status` output
   - Restart dev server: `npm run dev`

## Common Error Messages

### "Container is not running: exited"
- **Cause:** Container crashed during startup
- **Fix:** Check logs with `docker logs <container-name>`, fix the issue, restart

### "Port already in use"
- **Cause:** Another process is using the port
- **Fix:** Stop the conflicting process or change port in `supabase/config.toml`

### "Failed to fetch" / "ERR_CONNECTION_REFUSED"
- **Cause:** Auth service not running or not accessible
- **Fix:** Follow steps 1-4 above

### "Database error finding user"
- **Cause:** Database trigger not set up or migrations not applied
- **Fix:** Run `supabase db reset` to apply migrations

## Still Not Working?

1. **Check Supabase CLI Version:**
   ```powershell
   supabase --version
   ```
   Update if outdated: `npm install -g supabase@latest`

2. **Check Docker Version:**
   ```powershell
   docker --version
   ```
   Update Docker Desktop if outdated

3. **Check for Known Issues:**
   - Visit: https://github.com/supabase/cli/issues
   - Search for Windows-specific issues

4. **Try Alternative:**
   - Use hosted Supabase project temporarily
   - Link local project: `supabase link --project-ref <your-project-ref>`

## Success Indicators

When everything is working:
- ✅ `supabase status` shows all services running
- ✅ `docker ps` shows all Supabase containers as "Up (healthy)"
- ✅ `http://127.0.0.1:54321/auth/v1/health` returns 200 OK
- ✅ Signup form can successfully create users
- ✅ No `ERR_CONNECTION_REFUSED` errors in browser console

