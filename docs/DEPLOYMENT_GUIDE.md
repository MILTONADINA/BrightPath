# Deployment Guide

This guide covers deploying SchoolHub to various platforms, including local development, cloud services, and containerized environments.

---

## Table of Contents

1. [Local Development](#local-development)
2. [Docker Deployment](#docker-deployment)
3. [Cloud Platforms](#cloud-platforms)
4. [Backend Options](#backend-options)
5. [Environment Configuration](#environment-configuration)

---

## Local Development

### Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Access at http://localhost:8080
```

### Production Build (Local)

```bash
# Build the application
npm run build

# Preview production build
npm run preview

# Or serve the dist folder with any static server
npx serve dist -p 8080
```

---

## Docker Deployment

### Using Docker Compose (Recommended)

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Using Dockerfile Only

```bash
# Build image
docker build -t schoolhub:latest .

# Run container
docker run -p 8080:8080 \
  -e VITE_SUPABASE_URL=https://your-project.supabase.co \
  -e VITE_SUPABASE_PUBLISHABLE_KEY=your_anon_key_here \
  schoolhub:latest
```

---

## Cloud Platforms

### Vercel

**One-Click Deploy:**
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

**Manual Setup:**
```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Production deployment
vercel --prod
```

**Configuration:**
- Build Command: `npm run build`
- Output Directory: `dist`
- Install Command: `npm install`

### Netlify

**One-Click Deploy:**
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start)

**Manual Setup:**
```bash
# Install Netlify CLI
npm i -g netlify-cli

# Deploy
netlify deploy

# Production deployment
netlify deploy --prod
```

**netlify.toml:**
```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

### Railway

**Deploy via CLI:**
```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Initialize project
railway init

# Deploy
railway up
```

**Configuration:**
- Build Command: `npm run build`
- Start Command: `npx serve dist -p $PORT`

### Render

**Manual Setup:**
1. Connect your GitHub repository
2. Select "Static Site"
3. Configure:
   - Build Command: `npm run build`
   - Publish Directory: `dist`

### DigitalOcean App Platform

**Manual Setup:**
1. Create new app from GitHub
2. Configure:
   - Type: Static Site
   - Build Command: `npm run build`
   - Output Directory: `dist`

### AWS (S3 + CloudFront)

```bash
# Build application
npm run build

# Upload to S3
aws s3 sync dist/ s3://your-bucket-name --delete

# Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id YOUR_DIST_ID \
  --paths "/*"
```

---

## Backend Options

SchoolHub supports multiple backend configurations:

### Option 1: Lovable Cloud (Default)

Pre-configured Supabase backend via Lovable Cloud.

**Pros:**
- Zero setup required
- Automatic scaling
- Managed database, auth, storage

**Setup:**
Already configured via `.env` file.

### Option 2: Your Own Supabase Project

**Setup:**
```bash
# 1. Create Supabase project at supabase.com
# 2. Update .env file:
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
VITE_SUPABASE_PROJECT_ID=your-project-id

# 3. Run migrations
npx supabase db push
```

### Option 3: Self-Hosted Supabase

**Setup:**
```bash
# Clone Supabase
git clone https://github.com/supabase/supabase
cd supabase/docker

# Start services
docker-compose up -d

# Update .env with local URLs
VITE_SUPABASE_URL=http://localhost:8000
VITE_SUPABASE_PUBLISHABLE_KEY=your-local-anon-key
```

### Option 4: Alternative Backend (Advanced)

Replace Supabase with your own backend:

**Steps:**
1. Create custom API client in `src/integrations/`
2. Replace `@/integrations/supabase/client` imports
3. Implement auth, database, and storage interfaces
4. Update environment variables

---

## Environment Configuration

### Required Variables

```bash
# Backend URL
VITE_SUPABASE_URL=https://your-backend-url.com

# Public API key
VITE_SUPABASE_PUBLISHABLE_KEY=your-public-key

# Project identifier
VITE_SUPABASE_PROJECT_ID=your-project-id
```

### Platform-Specific Setup

**Vercel:**
```bash
vercel env add VITE_SUPABASE_URL
vercel env add VITE_SUPABASE_PUBLISHABLE_KEY
vercel env add VITE_SUPABASE_PROJECT_ID
```

**Netlify:**
```bash
netlify env:set VITE_SUPABASE_URL your-url
netlify env:set VITE_SUPABASE_PUBLISHABLE_KEY your-key
netlify env:set VITE_SUPABASE_PROJECT_ID your-id
```

**Docker:**
```bash
# Via docker-compose.yml
environment:
  - VITE_SUPABASE_URL=your-url
  - VITE_SUPABASE_PUBLISHABLE_KEY=your-key

# Or via .env file
docker-compose --env-file .env.production up
```

---

## Production Checklist

Before deploying to production:

### Security
- [ ] Environment variables configured correctly
- [ ] No sensitive data in code or commits
- [ ] HTTPS enabled
- [ ] CORS configured properly
- [ ] Rate limiting enabled

### Performance
- [ ] Production build tested (`npm run build`)
- [ ] Assets optimized (images, fonts)
- [ ] Lazy loading implemented
- [ ] Code splitting configured

### Monitoring
- [ ] Error tracking setup (optional)
- [ ] Analytics configured (optional)
- [ ] Uptime monitoring enabled
- [ ] Logging configured

### Testing
- [ ] Unit tests passing (`npm test`)
- [ ] E2E tests passing (`npm run test:e2e`)
- [ ] Manual testing completed
- [ ] Performance tested

---

## Troubleshooting

### Build Failures

**Problem:** `Module not found` errors
```bash
# Solution: Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

**Problem:** TypeScript errors
```bash
# Solution: Check types
npm run type-check
```

### Runtime Errors

**Problem:** "Failed to fetch" errors
- Check environment variables are set correctly
- Verify backend URL is accessible
- Check CORS configuration

**Problem:** Authentication not working
- Verify SUPABASE_URL and PUBLISHABLE_KEY are correct
- Check backend auth settings
- Ensure cookies/localStorage are enabled

### Performance Issues

**Problem:** Slow initial load
- Enable code splitting
- Implement lazy loading
- Optimize images (use WebP, lazy loading)
- Enable compression (gzip/brotli)

**Problem:** Large bundle size
```bash
# Analyze bundle
npm run build -- --mode analyze

# Check what's taking space
npx vite-bundle-visualizer
```

---

## Platform Comparison

| Platform | Difficulty | Cost | Best For |
|----------|-----------|------|----------|
| **Lovable Cloud** | ⭐ Easy | Free tier | Quick prototypes |
| **Vercel** | ⭐ Easy | Free tier | Production apps |
| **Netlify** | ⭐ Easy | Free tier | Static sites |
| **Railway** | ⭐⭐ Medium | Pay-as-you-go | Fullstack apps |
| **Render** | ⭐⭐ Medium | Free tier | Web services |
| **Docker** | ⭐⭐⭐ Hard | Self-hosted | Full control |
| **AWS** | ⭐⭐⭐⭐ Hard | Pay-as-you-go | Enterprise scale |

---

## Support

- **Documentation**: `docs/` folder
- **GitHub Issues**: Report bugs and request features
- **Community**: Discord/Slack (if available)

---

## Additional Resources

- [Vite Deployment Guide](https://vitejs.dev/guide/static-deploy.html)
- [React Deployment Docs](https://react.dev/learn/start-a-new-react-project#deploying-to-production)
- [Supabase Deployment](https://supabase.com/docs/guides/hosting/overview)
- [Docker Best Practices](https://docs.docker.com/develop/dev-best-practices/)
