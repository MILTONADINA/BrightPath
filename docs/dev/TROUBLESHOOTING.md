# Troubleshooting Guide

## Common Issues

### Installation

#### `npm install` fails with permission errors

```bash
# Clear npm cache
npm cache clean --force

# If on Linux/Mac, don't use sudo
# Instead, fix npm permissions
```

#### Node version mismatch

```bash
# Check required version
cat .nvmrc

# Use nvm to switch
nvm use
```

---

### Development Server

#### Port 5173 already in use

```bash
# Kill process on port
npx kill-port 5173

# Or use different port
npm run dev -- --port 3000
```

#### Hot reload not working

1. Check file watcher limits (Linux)
2. Restart dev server
3. Clear Vite cache: `rm -rf node_modules/.vite`

---

### Database / Supabase

#### Connection refused

**Symptoms**: `ECONNREFUSED` or timeout errors

**Solutions**:
1. Verify Supabase URL in `.env`
2. Check if Supabase project is paused
3. Verify network connectivity

#### RLS blocking access

**Symptoms**: Empty data, 403 errors

**Solutions**:
1. Verify user has correct role in `user_roles`
2. Check `tenant_id` in `profiles` table
3. Test with `is_platform_admin()` user

#### Migration errors

**Symptoms**: `relation does not exist`

**Solutions**:
```bash
# Check migration status
npx supabase migration list

# Reset and reapply
npx supabase db reset
```

---

### Authentication

#### Login fails silently

1. Check browser console for errors
2. Verify Supabase anon key is correct
3. Check rate limiting (5 attempts / 15 min)

#### Session not persisting

1. Check cookie settings
2. Verify CSRF token handling
3. Check token expiration

---

### Build & Deploy

#### Build fails with type errors

```bash
# Run typecheck for details
bash scripts/portal-typecheck-ratchet.sh

# Common fix: regenerate types
npm run db:generate-types
```

#### Bundle too large

```bash
# Analyze bundle
npm run analyze

# Check for duplicate dependencies
npm dedupe
```

---

### Testing

#### E2E tests timeout

**Solutions**:
1. Increase timeout in `playwright.config.ts`
2. Check test database has seed data
3. Verify auth flows work locally

#### Unit tests fail on CI

**Solutions**:
1. Check for time-dependent tests
2. Verify environment variables
3. Check for race conditions

---

### Common Error Messages

| Error | Cause | Fix |
|-------|-------|-----|
| `PGRST116` | No rows found | Expected for empty queries |
| `42P01` | Table doesn't exist | Run migrations |
| `permission denied` | RLS blocking | Check user roles/tenant |
| `JWT expired` | Token timeout | Refresh session |

---

## Getting Help

1. Check this guide
2. Search [GitHub Issues](https://github.com/MILTONADINA/BrightPath/issues)
3. Ask in [Discussions](https://github.com/MILTONADINA/BrightPath/discussions)
4. Contact support (see [SUPPORT.md](../../SUPPORT.md))
