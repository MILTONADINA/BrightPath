# Deployment & Portability Guide

## Overview

This SchoolHub application is built with React/TypeScript and uses Lovable Cloud (Supabase) for backend services. This guide covers deployment options and strategies for platform portability.

## Current Architecture

### Frontend
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **State Management**: React Query (TanStack Query)
- **Routing**: React Router v6

### Backend (Lovable Cloud/Supabase)
- **Database**: PostgreSQL with Row Level Security (RLS)
- **Authentication**: Supabase Auth (JWT-based)
- **Storage**: Supabase Storage (not currently used)
- **Edge Functions**: Deno-based serverless functions
- **Real-time**: Supabase Realtime subscriptions

## Deployment Options

### Option 1: Lovable Platform (Recommended - Zero Config)
**Best for**: Quick deployment, production-ready hosting

**Pros**:
- One-click deployment from Lovable editor
- Automatic SSL/HTTPS
- CDN distribution
- Automatic builds on changes
- Integrated with Lovable Cloud backend
- No DevOps required

**How to Deploy**:
1. Click "Publish" button in Lovable editor
2. Choose custom domain (optional)
3. Done! Your app is live

**Cost**: Included with Lovable subscription

---

### Option 2: Vercel (Easy - GitHub Required)
**Best for**: Professional hosting, CI/CD, team collaboration

**Pros**:
- Excellent performance and CDN
- Automatic deployments from Git
- Preview deployments for PRs
- Serverless functions support
- Free tier available

**Setup**:
```bash
# 1. Connect GitHub repo to Lovable
# 2. Import repo to Vercel

# 3. Configure environment variables in Vercel:
VITE_SUPABASE_URL=<your-supabase-url>
VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>

# 4. Deploy
```

**Build Settings**:
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`

---

### Option 3: Netlify (Easy - GitHub Required)
**Best for**: Jamstack deployment, form handling, simple hosting

**Setup**:
```bash
# 1. Connect GitHub repo
# 2. Configure in Netlify UI:

Build command: npm run build
Publish directory: dist

# 3. Add environment variables:
VITE_SUPABASE_URL=<your-value>
VITE_SUPABASE_ANON_KEY=<your-value>
```

**netlify.toml** (optional):
```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

---

### Option 4: AWS Amplify (Medium Difficulty)
**Best for**: AWS ecosystem integration, enterprise requirements

**Setup**:
1. Connect GitHub repository
2. Configure build settings
3. Add environment variables
4. Deploy

**Build Spec**:
```yaml
version: 1
frontend:
  phases:
    preBuild:
      commands:
        - npm ci
    build:
      commands:
        - npm run build
  artifacts:
    baseDirectory: dist
    files:
      - '**/*'
  cache:
    paths:
      - node_modules/**/*
```

---

### Option 5: Self-Hosted (Advanced)
**Best for**: Full control, specific security requirements, custom infrastructure

**Requirements**:
- Node.js 18+ server
- Nginx or Apache
- SSL certificate (Let's Encrypt)

**Setup**:
```bash
# 1. Clone repository
git clone <your-repo>
cd schoolhub

# 2. Install dependencies
npm install

# 3. Create .env file
cat > .env << EOF
VITE_SUPABASE_URL=<your-url>
VITE_SUPABASE_ANON_KEY=<your-key>
EOF

# 4. Build
npm run build

# 5. Serve dist/ folder with nginx
```

**Nginx Configuration**:
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    root /path/to/schoolhub/dist;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
    
    # Enable gzip
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
}
```

---

## Backend Portability

### Current Backend: Lovable Cloud (Supabase)

The application currently uses Lovable Cloud, which is built on Supabase. The backend provides:
- PostgreSQL database
- Authentication (JWT)
- Row Level Security
- Edge Functions (25+ deployed)
- Real-time subscriptions

### Portability Strategy

#### Strategy 1: Keep Using Supabase (Easiest)
**Recommended**: Deploy frontend anywhere, keep backend unchanged

**Steps**:
1. Deploy frontend to any platform (Vercel, Netlify, etc.)
2. Configure environment variables to point to same Supabase project
3. No code changes needed

**Pros**: Zero refactoring, works immediately
**Cons**: Still dependent on Supabase

---

#### Strategy 2: Migrate to Your Own Supabase Instance (Easy)
**For**: Organizations wanting self-managed Supabase

**Steps**:
1. Create new Supabase project
2. Export database schema: Run migrations from `supabase/migrations/`
3. Update environment variables
4. Deploy edge functions to new project
5. Migrate data (if needed)

**Estimated Effort**: 4-8 hours

---

#### Strategy 3: Abstract Database Layer (Medium Difficulty)
**For**: Platform flexibility, potential multi-backend support

**Steps**:
1. Create database abstraction layer
2. Implement adapters for different backends
3. Replace direct Supabase client calls
4. Test thoroughly

**File Changes Required**:
```
src/
├── lib/
│   ├── database/
│   │   ├── adapter.ts          # Abstract interface
│   │   ├── supabase-adapter.ts # Current implementation
│   │   └── postgres-adapter.ts # Alternative implementation
│   └── auth/
│       ├── adapter.ts
│       ├── supabase-auth.ts
│       └── custom-auth.ts
```

**Estimated Effort**: 40-80 hours

---

#### Strategy 4: Full Backend Migration (High Difficulty)
**For**: Complete platform independence

**Alternative Backends**:
- **Firebase**: Similar features, different pricing
- **AWS (Amplify + RDS)**: Enterprise-grade, complex
- **Custom Node.js API**: Full control, high maintenance
- **PocketBase**: Open-source, self-hosted

**Requirements**:
- Rewrite all database queries
- Replace authentication system
- Migrate edge functions to new platform
- Implement RLS equivalent
- Data migration

**Estimated Effort**: 200-400 hours

**Not Recommended** unless you have specific requirements that Supabase cannot meet.

---

## Edge Functions Portability

### Current: Supabase Edge Functions (Deno)

**Functions Deployed** (25 total):
- Payment processing (M-Pesa)
- PDF generation
- Email sending
- SMS/WhatsApp
- Scheduled tasks
- Webhooks

### Migration Options

#### Option 1: Vercel Serverless Functions
```typescript
// api/send-email.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Your logic here
}
```

#### Option 2: AWS Lambda
```typescript
// lambda/send-email.ts
export const handler = async (event: any) => {
  // Your logic here
};
```

#### Option 3: Netlify Functions
```typescript
// netlify/functions/send-email.ts
export const handler = async (event: any) => {
  // Your logic here
};
```

**Migration Effort**: 40-80 hours (rewrite all 25 functions)

---

## Environment Variables

### Required Variables

```bash
# Supabase (Required for current setup)
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key

# Optional: Custom backend
VITE_API_URL=https://your-api.com
VITE_AUTH_PROVIDER=supabase|firebase|custom
```

### Platform-Specific Setup

**Vercel**: Project Settings → Environment Variables
**Netlify**: Site Settings → Environment Variables  
**AWS Amplify**: App Settings → Environment Variables
**Self-hosted**: `.env` file in root directory

---

## Database Schema Portability

### Export Current Schema

```bash
# Using Supabase CLI
supabase db dump > schema.sql

# Or copy from migrations
cp supabase/migrations/*.sql ./exported-schema/
```

### Import to Other PostgreSQL

```bash
# To any PostgreSQL database
psql -h localhost -U postgres -d schoolhub < schema.sql
```

**Note**: Row Level Security policies are PostgreSQL native, so they will work on any PostgreSQL database.

---

## Deployment Checklist

### Pre-Deployment
- [ ] Run production readiness tests (use Deployment Testing tab)
- [ ] Verify all environment variables
- [ ] Test authentication flows
- [ ] Check M-Pesa integration (sandbox → production)
- [ ] Review RLS policies
- [ ] Run security audit
- [ ] Test on multiple browsers
- [ ] Test on mobile devices
- [ ] Check error handling
- [ ] Verify email templates

### Post-Deployment
- [ ] Monitor error logs
- [ ] Check database performance
- [ ] Test payment flows
- [ ] Verify SMS/email delivery
- [ ] Monitor API response times
- [ ] Set up uptime monitoring
- [ ] Configure backup strategy
- [ ] Document deployment process
- [ ] Train team on production access

---

## Cost Comparison

### Lovable Platform
- **Hosting**: Included with subscription
- **Backend**: Included (Lovable Cloud)
- **Total**: ~$50-100/month (estimate)

### Vercel + Supabase
- **Vercel**: Free tier or $20/month (Pro)
- **Supabase**: Free tier or $25/month (Pro)
- **Total**: $0-45/month

### Self-Hosted
- **Server**: $5-50/month (VPS)
- **Database**: $10-100/month (Managed PostgreSQL)
- **Total**: $15-150/month + DevOps time

---

## Recommended Deployment Path

### For Most Users:
1. **Start**: Deploy via Lovable (one click)
2. **Scale**: Move to Vercel if you need custom domains/CI/CD
3. **Enterprise**: Self-host or AWS if required by security/compliance

### For Platform Independence:
1. Export data regularly
2. Keep schema up to date in SQL files
3. Consider abstraction layers early if platform change is likely
4. Document all custom integrations

---

## Support & Resources

- **Lovable Docs**: https://docs.lovable.dev
- **Supabase Docs**: https://supabase.com/docs
- **Vercel Docs**: https://vercel.com/docs
- **This Project**: See `/docs` folder for specific guides

---

## Conclusion

**Current State**: ✅ Ready to deploy on Lovable with zero config

**Portability**: ⚠️ Moderate - Frontend is portable, backend requires planning

**Recommendation**: Deploy on Lovable or Vercel + keep Supabase backend unless you have specific requirements that mandate a different approach.

The architecture is modern, scalable, and follows best practices. With proper planning, you can migrate to any platform if needed in the future.
