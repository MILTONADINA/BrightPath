# Vercel Deployment Guide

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
6. ✅ **Ignore Files**: Added `.vercelignore` to speed up deployments

## Troubleshooting

### Build Fails

1. **Check Build Logs** in Vercel Dashboard
   - Look for specific error messages
   - Common issues: Missing env vars, TypeScript errors, dependency issues

2. **Verify Environment Variables**
   ```bash
   # All three must be set in Vercel:
   VITE_SUPABASE_URL
   VITE_SUPABASE_PUBLISHABLE_KEY
   VITE_SUPABASE_PROJECT_ID
   ```

3. **Test Build Locally**
   ```bash
   npm run build
   # If this fails locally, it will fail on Vercel
   ```

### Deployment Not Triggering

1. **Check Vercel Git Integration**
   - Settings → Git → Ensure GitHub app is connected
   - Verify correct repository is linked

2. **Check Branch Configuration**
   - Settings → Git → Production Branch should be `main`
   - Enable automatic deployments for git push

3. **Webhook Issues**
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
