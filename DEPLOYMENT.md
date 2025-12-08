# Deployment

## Supported Platforms

| Platform | Status | Recommended |
| -------- | ------ | ----------- |
| Vercel   | ✅     | ⭐          |
| Netlify  | ✅     |             |
| Render   | ✅     |             |
| Docker   | ✅     |             |

## Vercel Deployment

### One-Click Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/yourusername/brightpath)

### Manual Setup

1. Connect GitHub repository
2. Set environment variables
3. Deploy

### Environment Variables in Vercel

```
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJxxx...
VITE_SUPABASE_PROJECT_ID=xxx
```

## Build Process

```bash
# Install dependencies
npm ci

# Build
npm run build

# Output in dist/
```

## Production Configuration

### `vercel.json`

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
  "headers": [
    {
      "source": "/(.*)",
      "headers": [{ "key": "X-Frame-Options", "value": "DENY" }]
    }
  ]
}
```

## CI/CD Pipeline

GitHub Actions workflow:

1. Install dependencies
2. Run linting
3. Run type checking
4. Run unit tests
5. Run E2E tests
6. Build production
7. Deploy to Vercel

## Health Checks

- `/` - Main application
- Service worker registration
- Supabase connection test

## Rollback

```bash
# Vercel
vercel rollback

# Or redeploy previous commit
git revert HEAD
git push
```
