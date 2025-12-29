# Cloud Infrastructure Setup Guide

## Overview

BrightPath uses cloud-managed services instead of Docker for production deployments. All infrastructure runs on managed platforms for reliability and scalability.

---

## Required Services

### 1. ✅ Database - Supabase PostgreSQL

**Status:** Already configured ✅

Your `.env` file already has Supabase credentials.

---

### 2. 🔴 Redis - For Caching & Queues

**Recommended:** Upstash Redis (Serverless)

#### Setup Upstash Redis (Free Tier - 10K commands/day)

1. **Sign up:** https://upstash.com
2. **Create Redis database:**
   - Go to Console → Redis
   - Click "Create Database"
   - Choose region (closest to your users)
   - Select "Free" tier
3. **Get credentials:**
   - Copy `Endpoint` (your Redis host)
   - Copy `Password`
   - Copy `REST URL` and `REST Token` (for serverless)
4. **Update `.env`:**
   ```env
   REDIS_HOST=your-endpoint.upstash.io
   REDIS_PORT=6379
   REDIS_PASSWORD=your_password_here
   REDIS_TLS=true
   UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
   UPSTASH_REDIS_REST_TOKEN=your_token_here
   ```

#### Alternative: Redis Cloud

1. Sign up: https://redis.com/try-free
2. Create free database (30MB)
3. Get connection details
4. Update `.env` with host, port, password

---

### 3. 🔴 Meilisearch - For Full-Text Search

**Recommended:** Meilisearch Cloud

#### Setup Meilisearch Cloud (Free Tier - 100K documents)

1. **Sign up:** https://meilisearch.com/cloud
2. **Create project:**
   - Select region
   - Choose "Sandbox" (free tier)
3. **Get credentials:**
   - Copy `Host URL`
   - Copy `Master Key`
4. **Update `.env`:**
   ```env
   MEILISEARCH_HOST=https://ms-abc123xyz-456.sfo.meilisearch.io
   MEILISEARCH_API_KEY=your_master_key_here
   ```

#### Alternative: Self-Hosted Meilisearch

Deploy to Railway, Render, or your own server:

```bash
# Railway
railway up

# Docker on your server (if available)
docker run -d -p 7700:7700 \
  -e MEILI_MASTER_KEY=your_key \
  getmeili/meilisearch:latest
```

---

## Environment Setup Checklist

- [x] **Supabase** - Already configured
- [ ] **Redis** - Sign up for Upstash/Redis Cloud
- [ ] **Meilisearch** - Sign up for Meilisearch Cloud
- [ ] **Update `.env` files** - Add all credentials

---

## Update Backend .env File

Copy `backend/.env.example` to `backend/.env` and fill in:

```env
# Database (Already done)
DATABASE_URL=your_supabase_url

# Redis (New - add Upstash credentials)
REDIS_HOST=your-upstash.upstash.io
REDIS_PORT=6379
REDIS_PASSWORD=your_password
REDIS_TLS=true

# Meilisearch (New - add cloud credentials)
MEILISEARCH_HOST=https://your-instance.meilisearch.io
MEILISEARCH_API_KEY=your_api_key

# Supabase
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_KEY=your_service_key
```

---

## Update Frontend .env File

Add to `/Users/milto/Projects/BrightPath/.env`:

```env
# Backend API
VITE_API_URL=http://localhost:3000
VITE_GRAPHQL_URL=http://localhost:3000/graphql

# Supabase (Already configured)
VITE_SUPABASE_URL=your_url
VITE_SUPABASE_ANON_KEY=your_key
```

---

## Testing Infrastructure

### Test Redis Connection

```bash
cd backend
npm install
node -e "
const Redis = require('ioredis');
const redis = new Redis({
  host: 'your-host.upstash.io',
  port: 6379,
  password: 'your-password',
  tls: {}
});
redis.ping().then(r => console.log('Redis:', r));
"
```

Expected output: `Redis: PONG`

### Test Meilisearch Connection

```bash
curl https://your-instance.meilisearch.io/health \
  -H "Authorization: Bearer your_api_key"
```

Expected: `{"status":"available"}`

---

## Start Application

Once all services are configured:

```bash
# Backend
cd backend
npm install
npm run start:dev

# Frontend (in new terminal)
cd ..
npm install  
npm run dev
```

---

## Production Deployment

### Deploy Backend

**Options:**
- **Vercel** (recommended for Next.js/Node.js)
- **Railway** (easy deployment)
- **Render** (free tier available)
- **Heroku**

### Environment Variables

Set these in your deployment platform:
- All Redis credentials
- All Meilisearch credentials  
- All Supabase credentials
- JWT secrets
- CORS origins

### Deploy Frontend

**Options:**
- **Vercel** (recommended)
- **Netlify**
- **Cloudflare Pages**

---

## Cost Estimation

| Service | Free Tier | Paid (if needed) |
|---------|-----------|------------------|
| **Supabase** | 500MB DB, 2GB storage | $25/mo (Pro) |
| **Upstash Redis** | 10K commands/day | $0.20/100K commands |
| **Meilisearch Cloud** | 100K documents | $29/mo (Production) |
| **Total** | **$0/month** 🎉 | ~$54/mo (if scaling) |

Free tier is sufficient for development and small deployments!

---

## Troubleshooting

### Redis Connection Issues

- ✅ Check TLS is enabled for Upstash
- ✅ Verify password and host
- ✅ Check firewall/network access

### Meilisearch Issues

- ✅ Verify Master Key is correct
- ✅ Check HTTPS URL (not HTTP)
- ✅ Ensure indexes are created

### Database Issues

- ✅ Supabase credentials correct
- ✅ Run Prisma migrations: `npx prisma migrate dev`
- ✅ Check connection pooling settings

---

## Next Steps

1. ✅ Sign up for Upstash Redis
2. ✅ Sign up for Meilisearch Cloud
3. ✅ Update `.env` files with credentials
4. ✅ Test connections
5. ✅ Run migrations: `cd backend && npx prisma migrate dev`
6. ✅ Start development servers
7. ✅ Run E2E tests: `npm run test:e2e`

---

## Support & Resources

- **Upstash Docs:** https://docs.upstash.com/redis
- **Meilisearch Docs:** https://docs.meilisearch.com
- **Supabase Docs:** https://supabase.com/docs
- **BrightPath Issues:** [Open an issue if needed]
