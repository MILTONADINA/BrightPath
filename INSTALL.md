# Installation Guide

Complete installation and setup guide for BrightPath / SchoolHub Africa.

## Prerequisites

### Required
- **Node.js** 20.0.0 or higher
- **npm** 9.0.0 or higher
- **Git** for version control
- **Supabase Account** (free tier available)

### Optional
- **Docker Desktop** (for local Supabase development)
- **Supabase CLI** (for local development)

## Quick Installation

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/brightpath.git
cd brightpath
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

```bash
# Copy example file
cp .env.example .env.local

# Edit .env.local with your Supabase credentials
# See CONFIG.md for detailed configuration
```

### 4. Start Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:8080`

## Detailed Setup

### Option 1: Using Supabase Cloud (Recommended for Quick Start)

1. **Create Supabase Project:**
   - Go to [supabase.com](https://supabase.com)
   - Create a new project
   - Wait for project to be ready (~2 minutes)

2. **Get Credentials:**
   - Go to Project Settings > API
   - Copy `Project URL` → `VITE_SUPABASE_URL`
   - Copy `anon public` key → `VITE_SUPABASE_ANON_KEY`

3. **Configure Environment:**
   ```bash
   # .env.local
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

4. **Run Database Migrations:**
   - Go to Supabase Dashboard > SQL Editor
   - Run migration files from `supabase/migrations/`

5. **Seed Database (Optional):**
   ```sql
   -- Run supabase/seed.sql in SQL Editor
   ```

### Option 2: Using Local Supabase (Recommended for Development)

1. **Install Supabase CLI:**
   ```bash
   npm install -g supabase
   # Or via package manager:
   # Windows: scoop install supabase
   # macOS: brew install supabase/tap/supabase
   ```

2. **Start Docker Desktop:**
   - Ensure Docker Desktop is running

3. **Initialize Supabase:**
   ```bash
   supabase init
   ```

4. **Start Local Supabase:**
   ```bash
   supabase start
   ```

   This will output:
   ```
   API URL: http://127.0.0.1:54321
   anon key: your-anon-key
   service_role key: your-service-role-key
   ```

5. **Configure Environment:**
   ```bash
   # .env.local
   VITE_SUPABASE_URL=http://127.0.0.1:54321
   VITE_SUPABASE_ANON_KEY=your-anon-key-from-output
   ```

6. **Run Migrations:**
   ```bash
   supabase db reset  # Applies all migrations
   ```

## Verification

### 1. Check Installation

```bash
# Check Node.js version
node --version  # Should be >= 20.0.0

# Check npm version
npm --version  # Should be >= 9.0.0

# Verify dependencies installed
npm list --depth=0
```

### 2. Run Tests

```bash
# Unit tests
npm run test

# E2E tests (requires dev server running)
npm run test:e2e

# Linting
npm run lint

# Type checking
npm run typecheck
```

### 3. Start Development Server

```bash
npm run dev
```

Visit `http://localhost:8080` and verify:
- Application loads without errors
- Can navigate to login page
- No console errors

## Production Build

### Build for Production

```bash
npm run build
```

Output will be in `dist/` directory.

### Preview Production Build

```bash
npm run preview
```

### Deploy

See [Deployment Guide](docs/technical/DEPLOYMENT.md) for deployment guides:
- Vercel
- Netlify
- Self-hosted

## Troubleshooting

### Common Issues

#### 1. Node.js Version Mismatch

**Error:** `The engine "node" is incompatible with this module`

**Solution:**
```bash
# Use nvm to switch Node.js version
nvm install 20
nvm use 20
```

#### 2. Port Already in Use

**Error:** `Port 8080 is already in use`

**Solution:**
```bash
# Change port in vite.config.ts or use different port
npm run dev -- --port 3000
```

#### 3. Supabase Connection Failed

**Error:** `Failed to connect to Supabase`

**Solution:**
- Verify `VITE_SUPABASE_URL` is correct
- Check `VITE_SUPABASE_ANON_KEY` is correct
- Ensure Supabase project is active
- Check network/firewall settings

#### 4. Database Migration Errors

**Error:** `Migration failed`

**Solution:**
- Ensure all previous migrations are applied
- Check database permissions
- Review migration SQL for syntax errors
- Run migrations in order

#### 5. TypeScript Errors

**Error:** `Type errors in build`

**Solution:**
```bash
# Check types
npm run typecheck

# Fix auto-fixable issues
npm run lint -- --fix
```

### Getting Help

- **Documentation:** See root-level docs or [docs/technical/](docs/technical/) for detailed guides
- **FAQ:** See [FAQ.md](FAQ.md)
- **Issues:** Open an issue on GitHub
- **Discussions:** Use GitHub Discussions

## Next Steps

After installation:

1. **Configure Application:**
   - See [CONFIG.md](CONFIG.md) for configuration options
   - Set up payment providers (if needed)
   - Configure communication services

2. **Set Up First Tenant:**
   - Create organization
   - Add schools
   - Create users

3. **Explore Features:**
   - Student management
   - Staff management
   - Fee management
   - Reports & Analytics

4. **Read Documentation:**
   - [ARCHITECTURE.md](ARCHITECTURE.md) - System architecture
   - [API.md](API.md) - API reference
   - [STYLEGUIDE.md](STYLEGUIDE.md) - Code style guide

## System Requirements

### Minimum Requirements
- **CPU:** 2 cores
- **RAM:** 4GB
- **Storage:** 10GB
- **Network:** Broadband connection

### Recommended Requirements
- **CPU:** 4+ cores
- **RAM:** 8GB+
- **Storage:** 20GB+ SSD
- **Network:** Stable broadband connection

### Browser Support
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile browsers (iOS Safari, Chrome Mobile)

## Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [React Documentation](https://react.dev)
- [TypeScript Documentation](https://www.typescriptlang.org/docs)
- [Vite Documentation](https://vitejs.dev)

---

**Need help?** Check [FAQ.md](FAQ.md) or open an issue on GitHub.

