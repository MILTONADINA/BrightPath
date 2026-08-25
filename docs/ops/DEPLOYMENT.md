> **DEPRECATED** — This document is outdated. For current deployment instructions, see [`docs/deployment/DEPLOYMENT_GUIDE.md`](../deployment/DEPLOYMENT_GUIDE.md).

# Deployment Guide

## Environments

| Environment | URL | Purpose |
|-------------|-----|---------|
| Development | localhost:5173 | Local development |
| Staging | staging.brightpath.app | Pre-production testing |
| Production | brightpath.app | Live system |

---

## Build Process

### Production Build

```bash
# Build for production
npm run build

# Output: /dist folder
```

### Build Verification

```bash
# Verify before deploy
npm run lint
bash scripts/portal-typecheck-ratchet.sh
npm test
npm run build
```

---

## Deployment Options

### Vercel (Recommended)

1. Connect repo to Vercel
2. Set environment variables
3. Deploy on push to main

```json
// vercel.json is pre-configured
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist"
}
```

### Netlify

```toml
# netlify.toml is pre-configured
[build]
  command = "npm run build"
  publish = "dist"
```

### Docker

```bash
# Build image
docker build -t brightpath .

# Run container
docker run -p 3000:80 brightpath
```

---

## Environment Variables

Set in deployment platform:

```bash
# Required
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJhb...

# Optional
VITE_SENTRY_DSN=***REMOVED***
```

See [Environment Guide](../dev/ENVIRONMENT.md)

---

## Database Migrations

Before deploying new features:

```bash
# Apply migrations to production
npx supabase db push --linked
```

---

## Rollback Procedure

### Application Rollback

1. Identify last good deployment
2. In Vercel/Netlify: Rollback to previous deployment
3. Or: `git revert` and redeploy

### Database Rollback

1. Identify migration to revert
2. Create down migration
3. Test in staging
4. Apply to production

---

## Health Checks

After deployment verify:

1. ✅ Homepage loads
2. ✅ Login works
3. ✅ Dashboard renders
4. ✅ No console errors
5. ✅ API calls succeed

---

## Post-Deploy Checklist

- [ ] Verify build succeeded
- [ ] Check error monitoring (Sentry)
- [ ] Test critical flows
- [ ] Monitor performance
- [ ] Check logs for errors
