# Developer Setup Guide

## Prerequisites

| Requirement | Version | Purpose |
|-------------|---------|---------|
| Node.js | 20+ | Runtime |
| npm | 9+ | Package manager |
| Git | 2.40+ | Version control |
| Supabase CLI | Latest | Local development |

## Installation

### 1. Clone Repository

```bash
git clone https://github.com/MILTONADINA/BrightPath.git
cd BrightPath
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Setup

```bash
# Copy environment template
cp .env.example .env
```

Edit `.env` with your credentials. See [ENVIRONMENT.md](ENVIRONMENT.md) for details.

### 4. Database Setup

For local development with Supabase:

```bash
# Start Supabase locally
npx supabase start

# Apply migrations
npx supabase db push

# Seed test data (optional)
npm run db:seed
```

See [DATABASE.md](DATABASE.md) for full database setup.

### 5. Start Development Server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

---

## IDE Setup

### VS Code (Recommended)

Install extensions:
- ESLint
- Prettier
- TypeScript Vue Plugin (Volar)
- Tailwind CSS IntelliSense

Settings are pre-configured in `.vscode/`.

### Cursor

Import settings from `.cursorrules`.

---

## Common Issues

### Port 5173 in use

```bash
# Kill process on port
npx kill-port 5173
# Or use different port
npm run dev -- --port 3000
```

### Supabase connection failed

1. Check `.env` has correct SUPABASE_URL
2. Verify Supabase project is running
3. Check network/firewall

See [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for more.

---

## Next Steps

- [Environment Variables](ENVIRONMENT.md)
- [Available Commands](COMMANDS.md)
- [Database Guide](DATABASE.md)
