# Local Setup

## Prerequisites

- **Node.js** 20+ and **npm** 9+
- **Supabase Account** (for backend services)
- **Git** (for version control)
- **Docker** (optional, for local Supabase)

## Quick Start

```bash
# Clone the repository
git clone https://github.com/your-org/brightpath.git
cd brightpath

# Install dependencies
npm install

# Copy environment variables template
cp env.example.txt .env

# Configure environment variables (see ENVIRONMENT-VARIABLES.md)
# Edit .env with your Supabase credentials
```

## Local Development Setup

### Option 1: Using Local Supabase (Recommended for Development)

This setup uses Supabase CLI with Docker to run a local Supabase instance.

#### Prerequisites
- **Supabase CLI** installed (`npm install -g supabase` or via Scoop/Chocolatey)
- **Docker Desktop** running on Windows

#### Windows PowerShell Setup Steps

```powershell
# 1. Navigate to project directory
cd C:\Users\milto\Desktop\BrightPath

# 2. Initialize Supabase (if not already done)
supabase init

# 3. Start local Supabase (this starts Docker containers)
supabase start

# The output will show:
#   API URL: http://127.0.0.1:54321
#   anon key: <your-anon-key>
#   service_role key: <your-service-role-key>
#   project_id: <your-project-id>
#
# Copy these values for your .env.local file

# 4. Create .env.local file (copy from .env.local.example if it exists)
# Or create manually with these values from step 3:
#   VITE_SUPABASE_URL=http://127.0.0.1:54321
#   VITE_SUPABASE_ANON_KEY=<your-anon-key>
#   VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-key>
#   VITE_SUPABASE_PROJECT_ID=<your-project-id>

# 5. Apply migrations (creates all tables and RLS policies)
supabase db reset
# This command:
#   - Resets the database
#   - Applies all migrations from supabase/migrations/
#   - Runs seed.sql to populate test data

# 6. Verify setup
supabase status
# Should show all services running

# 7. Access Supabase Studio (web UI)
# Open: http://127.0.0.1:54323
# Login with the credentials shown in `supabase start` output
```

#### Quick Setup Script

For automated setup, use the PowerShell script:

```powershell
# Run the setup script
.\scripts\setup-local-supabase.ps1
```

This script will:
- Check for Supabase CLI installation
- Initialize Supabase if needed
- Start Supabase services
- Apply migrations
- Seed the database
- Display connection details

### Option 2: Link to Production Supabase (For Schema Sync)

If you want to sync with your production database schema:

```powershell
# Link to production project
supabase link --project-ref <your-project-ref>

# Pull complete schema from production
supabase db pull

# This creates migration files in supabase/migrations/
# Then reset local database with production schema
supabase db reset
```

### Option 3: Using Remote Supabase (Not Recommended for Local Dev)

For local development, use Option 1. Only use remote Supabase if you need to test against production data (use a separate test project, not production).

## Development Server

```bash
# Start development server (runs on http://localhost:8080)
npm run dev
```

## Database Setup

### Apply Migrations

```powershell
# Reset database and apply all migrations (recommended for local dev)
supabase db reset
# This applies migrations AND runs seed.sql

# Or apply migrations only (without resetting)
supabase migration up

# Check migration status
supabase migration list
```

### Seed Database

The seed file (`supabase/seed.sql`) is automatically run when you execute `supabase db reset`.

To manually seed (if you've already applied migrations):

```powershell
# Connect to local database and run seed file
supabase db execute --file supabase/seed.sql
```

### Creating Test Users

After seeding, create test users via:

1. **Supabase Studio** (http://127.0.0.1:54323):
   - Go to Authentication → Users
   - Click "Add User" and create users for each role
   - Note the user IDs

2. **Then update seed.sql** or run SQL directly:
   ```sql
   -- Insert profile for auth user
   INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone)
   VALUES ('<auth-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test User', 'test@example.com', '+254712345678');

   -- Assign role
   INSERT INTO user_roles (user_id, role, tenant_id, school_id)
   VALUES ('<auth-user-id>', 'teacher', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100');
   ```

### Test User Credentials

See [TEST-USERS.md](TEST-USERS.md) for a list of test user credentials (after creating them).

## Verification

```bash
# Run tests
npm run test

# Type checking
npm run typecheck

# Linting
npm run lint

# Security audit
node scripts/security-audit.js
```

## Troubleshooting

### Port Already in Use
- Change port in `vite.config.ts` or use `npm run dev -- --port 3000`

### Supabase Connection Errors
- Verify environment variables in `.env`
- Check Supabase project status
- Ensure migrations are applied

### Build Errors
- Clear cache: `npm cache clean --force`
- Delete `node_modules` and reinstall: `rm -rf node_modules && npm install`

For environment configuration, see [ENVIRONMENT-VARIABLES.md](ENVIRONMENT-VARIABLES.md).
