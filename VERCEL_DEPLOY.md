# Vercel Deployment Guide

## Prerequisites

### Configure Git Email (Critical!)
Before deploying, ensure your Git commits use an email associated with your GitHub account:

```bash
# Check current email
git config user.email

# Set to your GitHub email
git config user.email "miltonadina@gmail.com"
git config user.name "Your Name"

# Verify it matches your GitHub account email
```

**Why?** Vercel requires commit author emails to be associated with a GitHub account that has access to the Vercel team.

## Quick Setup

1. **Connect GitHub to Vercel**
   - Go to [vercel.com](https://vercel.com)
   - Click "Add New Project"
   - Import your GitHub repository
   - Vercel will auto-detect Vite configuration

2. **Configure Environment Variables**

   In Vercel Dashboard → Settings → Environment Variables, add:

   ```
   VITE_SUPABASE_URL=https://ffvsnhehnjdgowbubxub.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmdnNuaGVobmpkZ293YnVieHViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxNzUzNzMsImV4cCI6MjA3NDc1MTM3M30.06V9pGnU1CGaqt02UJnRkwpujQMI1RM3unFdYUbyE6A
   VITE_SUPABASE_PROJECT_ID=ffvsnhehnjdgowbubxub
   ```

   **Important:** Enable these for all environments (Production, Preview, Development)

3. **Build Settings** (Auto-detected)
   - Framework Preset: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Install Command: `npm install`

## Auto-Deploy Configuration

### Push to Deploy
- **Main branch** → Deploys to Production
- **Other branches** → Creates Preview Deployments
- Every commit triggers automatic build and deploy

### What's Fixed in This Setup

1. ✅ **Missing Scripts**: Added `typecheck` script for CI/CD
2. ✅ **CSS Validation**: Created `scripts/check-css-imports.cjs` for case-sensitive path checks
3. ✅ **Build Configuration**: Optimized `vercel.json` with proper headers and caching
4. ✅ **Environment Variables**: Fallbacks in `vite.config.ts` (but set proper ones in Vercel)
5. ✅ **GitHub Actions**: Updated workflows to be non-blocking
6. ✅ **Ignore Files**: Fixed `.vercelignore` pattern to prevent excluding source code
   - **Critical Fix (Nov 4, 2025):** Changed `supabase/` to `/supabase/` to only match root directory
   - This prevents `src/integrations/supabase/` from being excluded during deployment
   - See `VERCEL_BUILD_FIX_REPORT.md` for detailed analysis

## Troubleshooting

### Build Fails

1. **Check Build Logs** in Vercel Dashboard
   - Look for specific error messages
   - Common issues: Missing env vars, TypeScript errors, dependency issues

2. **"Could not load src/integrations/supabase/client.ts" Error**
   - ✅ **FIXED**: `.vercelignore` pattern corrected to `/supabase/` (with leading slash)
   - This ensures only root-level `supabase/` directory is excluded
   - Source code in `src/integrations/supabase/` is now properly included
   - See `VERCEL_BUILD_FIX_REPORT.md` for full details

3. **Verify Environment Variables**
   ```bash
   # All three must be set in Vercel:
   VITE_SUPABASE_URL
   VITE_SUPABASE_PUBLISHABLE_KEY
   VITE_SUPABASE_PROJECT_ID
   ```

4. **Test Build Locally**
   ```bash
   npm run build
   # If this fails locally, it will fail on Vercel
   ```

### Deployment Not Triggering

1. **Check Git Email Configuration** ⚠️ Most Common Issue
   ```bash
   # Your commit email must match your GitHub account
   git config user.email

   # If wrong, set correct email
   git config user.email "miltonadina@gmail.com"

   # Amend last commit
   git commit --amend --reset-author --no-edit
   git push --force-with-lease origin main
   ```

2. **Check Vercel Git Integration**
   - Settings → Git → Ensure GitHub app is connected
   - Verify correct repository is linked

3. **Check Branch Configuration**
   - Settings → Git → Production Branch should be `main`
   - Enable automatic deployments for git push

4. **Webhook Issues**
   - Go to GitHub repo → Settings → Webhooks
   - Verify Vercel webhook exists and shows recent deliveries
   - Re-deliver failed webhooks if needed

### Runtime Errors

1. **Check Browser Console** on deployed site
2. **Environment Variables** - Ensure they're set for Production
3. **Check Vercel Logs** - Runtime logs in dashboard

## Manual Deploy

If auto-deploy isn't working, you can manually trigger:

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy from command line
vercel --prod
```

## Post-Deployment Checklist

- [ ] Environment variables set for all environments
- [ ] Production deployment successful
- [ ] Preview deployments working on new branches
- [ ] Custom domain configured (if needed)
- [ ] SSL certificate active
- [ ] Application loads without errors
- [ ] Database connections working
- [ ] Authentication flows working

## Getting Help

- Vercel Docs: https://vercel.com/docs
- Vercel Support: https://vercel.com/support
- Check build logs in Vercel Dashboard for specific errors
