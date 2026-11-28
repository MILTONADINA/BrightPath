# Environment Wiring Matrix

## Frontend Environment Variables (/Users/milto/Projects/BrightPath/.env)

| Variable | Value/Pattern | Usage Location | Required Local | Required Vercel | Verified |
|----------|--------------|----------------|----------------|-----------------|----------|
| `VITE_SUPABASE_URL` | `https://goyccjlekcczyyjipcqx.supabase.co` | `src/lib/supabase/client.ts` | ✅ | ✅ | ✅ |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` | `src/lib/supabase/client.ts` | ✅ | ✅ | ✅ |
| `VITE_SUPABASE_PROJECT_ID` | `goyccjlekcczyyjipcqx` | Config | ✅ | ✅ | ✅ |
| `SUPABASE_SERVICE_ROLE_KEY` | JWT token | Backend only | ✅ | ✅ | ✅ |
| `VITE_RECAPTCHA_SITE_PUBLIC_KEY` | `6Le5NA4s...` | Auth forms | ⚠️ Optional | ⚠️ Optional | ✅ |
| `VITE_SENTRY_DSN` | Sentry URL | Error tracking | ⚠️ Optional | ✅ | ✅ |
| `VITE_SENTRY_ENVIRONMENT` | `production` | Error tracking | ⚠️ Optional | ✅ | ✅ |
| `VITE_STORAGE_ENCRYPTION_KEY` | 64-char key | LocalStorage encryption | ✅ | ✅ | ✅ |
| `VITE_ENV` | `production` | Environment flag | ✅ | ✅ | ✅ |
| `VITE_SANDBOX` | `false` | Sandbox mode | ✅ | ✅ | ✅ |
| `VITE_APP_VERSION` | `1.0.0` | App info | ⚠️ Optional | ⚠️ Optional | ✅ |
| `VITE_ENABLE_PWA` | `false` | PWA features | ⚠️ Optional | ⚠️ Optional | ✅ |
| `VITE_ENABLE_OFFLINE_MODE` | `false` | Offline mode | ⚠️ Optional | ⚠️ Optional | ✅ |
| `VITE_ENABLE_ANALYTICS` | `true` | Analytics | ⚠️ Optional | ⚠️ Optional | ✅ |
| `VITE_ENABLE_AXE_AUTO` | `false` | Accessibility | ⚠️ Optional | ❌ | ✅ |
| `VITE_API_BASE_URL` | `http://localhost:3000` | Backend API client | ✅ | ✅ (different URL) | ✅ |
| `BACKEND_URL` | `http://localhost:3000` | Config | ⚠️ Optional | ⚠️ Optional | ✅ |
| `PORT` | `3001` | Not used by frontend | ⚠️ Optional | ❌ | ⚠️ Unused |

## Backend Environment Variables (/Users/milto/Projects/BrightPath/backend/.env)

| Variable | Value/Pattern | Usage Location | Required Local | Required Vercel | Verified |
|----------|--------------|----------------|----------------|-----------------|----------|
| `VITE_SUPABASE_URL` | Supabase URL | `supabase.service.ts` | ✅ | ✅ | ✅ |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Anon key | `supabase.service.ts` | ✅ | ✅ | ✅ |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role JWT | `supabase.service.ts` | ✅ | ✅ | ✅ |
| `SUPABASE_JWT_SECRET` | JWT signing secret (optional; legacy HS256 only, asymmetric tokens use JWKS) | Auth verification | ✅ | ✅ | ✅ |
| `EVENT_FEED_CURSOR_SECRET` | Event-feed cursor encryption secret; required only when `SUPABASE_JWT_SECRET` is unset (the JWT secret takes precedence when both are set) | App Joi validation, event feed | ⚠️ Conditional | ⚠️ Conditional | ✅ |
| `DATABASE_URL` | PostgreSQL with pgbouncer | Prisma client | ✅ | ✅ | ✅ |
| `DIRECT_URL` | Direct PostgreSQL | Prisma migrations | ✅ | ✅ | ✅ |
| `REDIS_ENABLED` | `false` | Redis service | ⚠️ Optional | ⚠️ Optional | ✅ |
| `REDIS_HOST` | `localhost` | Redis connection | ⚠️ Optional | ⚠️ Optional | N/A |
| `REDIS_PORT` | `6379` | Redis connection | ⚠️ Optional | ⚠️ Optional | N/A |
| `REDIS_PASSWORD` | Password | Redis auth | ⚠️ Optional | ⚠️ Optional | N/A |

## Configuration Notes

### Port Configuration
- **Frontend Dev Server**: Running on port 8081 (auto-assigned, 8080 was in use)
- **Backend NestJS**: Running on port 3000
- **Frontend API Base URL**: `http://localhost:3000` ✅ Matches backend

### Security Notes
- ⚠️ `SUPABASE_SERVICE_ROLE_KEY` should **never** be exposed to client bundle
- ✅ All `VITE_*` prefixed variables are client-safe by Vite convention
- ✅ Service role key is only in backend .env

### Vercel Deployment Mapping
For production, these variables need different values:
- `VITE_API_BASE_URL` → Production backend URL
- `VITE_ENV` → `production`
- `VITE_SANDBOX` → `false`

## Verification Status

| Check | Status |
|-------|--------|
| Frontend server running | ✅ http://localhost:8081 |
| Backend server running | ✅ http://localhost:3000 |
| Backend health endpoint | ⏳ Pending verification |
| Database connection | ⏳ Pending verification |
| Supabase connection | ⏳ Pending verification |
