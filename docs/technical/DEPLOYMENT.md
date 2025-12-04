# Deployment Guide

## Pre-Deployment Checklist

- [ ] All tests passing (`npm run test`)
- [ ] Build successful (`npm run build`)
- [ ] Environment variables configured
- [ ] Database migrations applied
- [ ] Edge functions deployed
- [ ] Security audit passed
- [ ] Performance baseline met

## Deployment Platforms

### Vercel (Recommended)

1. **Connect Repository**
   - Import project from GitHub
   - Configure build settings

2. **Environment Variables**
   - Add all required variables (see [ENVIRONMENT-VARIABLES.md](ENVIRONMENT-VARIABLES.md))
   - Set production values

3. **Build Configuration**
   - Build command: `npm run build`
   - Output directory: `dist`
   - Framework: Vite

4. **Deploy**
   - Push to main branch triggers deployment
   - Preview deployments for PRs

### Netlify

1. **Connect Repository**
   - Import from GitHub
   - Configure build settings

2. **Build Settings**
   - Build command: `npm run build`
   - Publish directory: `dist`

3. **Environment Variables**
   - Add via Netlify dashboard
   - Set production values

4. **Deploy**
   - Automatic deployments on push
   - Preview deployments for branches

## Database Deployment

### Apply Migrations

```bash
# Using Supabase CLI
supabase db push

# Or via Supabase Dashboard
# SQL Editor → Run migration files
```

### Verify Schema

```bash
npm run db:migrate:status
```

## Edge Functions Deployment

```bash
# Deploy all functions
supabase functions deploy

# Deploy specific function
supabase functions deploy function-name
```

## Post-Deployment

1. **Verify Deployment**
   - Check health endpoint
   - Test critical user flows
   - Verify environment variables

2. **Monitor**
   - Set up Sentry error tracking
   - Configure uptime monitoring
   - Set up alerting

3. **Documentation**
   - Update deployment logs
   - Document any issues
   - Update runbooks

For monitoring setup, see [OBSERVABILITY.md](OBSERVABILITY.md).

