# Local Setup

## Prerequisites

- Node.js 18+
- npm or pnpm
- Docker Desktop (for local Supabase)
- Git

## Quick Start

```bash
# Clone repository
git clone https://github.com/yourusername/brightpath.git
cd brightpath

# Install dependencies
npm install

# Copy environment file
cp .env.example .env.local

# Start development server
npm run dev
```

## Environment Setup

Edit `.env.local` with your Supabase credentials:

```env
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJxxx...
VITE_SUPABASE_PROJECT_ID=xxx
```

## Local Supabase (Optional)

For full local development:

```bash
# Start local Supabase
supabase start

# Run migrations
supabase db reset

# Create test users
npx tsx scripts/create-test-users.ts
```

## Available Scripts

| Command             | Description      |
| ------------------- | ---------------- |
| `npm run dev`       | Start dev server |
| `npm run build`     | Production build |
| `npm run test`      | Run unit tests   |
| `npm run test:e2e`  | Run E2E tests    |
| `npm run lint`      | Run ESLint       |
| `npm run typecheck` | TypeScript check |

## Ports

| Service         | Port  |
| --------------- | ----- |
| Vite Dev Server | 5173  |
| Supabase Studio | 54323 |
| Supabase API    | 54321 |
| PostgreSQL      | 54322 |

## Troubleshooting

### Port in use

```bash
npx kill-port 5173
```

### Clear cache

```bash
rm -rf node_modules/.vite
npm run dev
```

### Reset Supabase

```bash
supabase stop --no-backup
supabase start
```
