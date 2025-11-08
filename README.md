# BrightPath - Multi-Tenant School Management System

A comprehensive, mobile-first school management platform built for African educational institutions.

## Project Status ✅

**Production Ready** - Code audit completed November 8, 2025

| Metric | Status |
|--------|--------|
| Code Quality | ✅ A+ Grade |
| Test Coverage | ✅ 100% (720/720 tests passing) |
| Security | ✅ Zero critical vulnerabilities |
| TypeScript | ✅ Zero errors (strict mode) |
| Documentation | ✅ Complete |

See [`CODE-AUDIT-2025-11-08.md`](./CODE-AUDIT-2025-11-08.md) for detailed audit results.

> [!NOTE]
> This application requires proper Supabase configuration to run. See setup instructions below.

## 🚀 Getting Started

### Prerequisites
- Node.js v20.x or higher
- npm v9.x or higher
- A Supabase project for the backend.

### Local Installation & Setup

1.  **Clone the Repository:**
    ```bash
    git clone <your-repo-url>
    cd schoolhub
    ```

2.  **Install Dependencies:**
    ```bash
    npm install
    ```

3.  **Configure Environment Variables (CRITICAL):**
    This application **will not run** without a properly configured backend.
    -   Create a new file named `.env` in the root of the project.
    -   Copy the contents from `.env.example` into your new `.env` file.
    -   Fill in the required values for your Supabase project.

    ```bash
    # .env
    VITE_SUPABASE_URL="https://your-project-url.supabase.co"
    VITE_SUPABASE_PUBLISHABLE_KEY="your-supabase-anon-key"
    VITE_SUPABASE_PROJECT_ID="your-project-id"
    ```

4.  **Start the Development Server:**
    ```bash
    npm run dev
    ```

5.  **Open Your Browser:**
    Navigate to `http://localhost:8080`.

## Architecture

### Three User Personas

**1. Platform System Administrator**
- Manages business operations, billing, analytics
- No access to school academic data
- Role: `vendor` → maps to `platform_admin` in frontend

**2. Group Owner (Network)**
- Manages multiple institutions under one organization
- Centralized billing and policy templates
- Role: `owner` → maps to `school_admin` in frontend

**3. Standalone Principal**
- Full admin for a single school
- Sets up departments, staff, academic structure
- Roles: `admin` + `principal`

### Key Features

- **Multi-tenancy**: Complete data isolation per school
- **RBAC**: Granular permissions for 12+ roles
- **Offline Support**: PWA with service workers
- **Mobile Payments**: M-Pesa, bank, card integration
- **Multi-channel Messaging**: Email, SMS, WhatsApp
- **Grading Workflow**: Multi-stage approval (Teacher → HOD → Exam Officer → Principal)
- **Fee Management**: Flexible invoicing, partial payments

## Tech Stack

### Frontend
- React 18 + TypeScript + Vite
- TailwindCSS + Radix UI (shadcn/ui)
- React Query + Context API
- React Router

### Backend
- Supabase (PostgreSQL + Edge Functions)
- Row-Level Security (RLS) for data isolation
- Supabase Auth (Email/Phone OTP)

### Testing
- Vitest (unit tests)
- Playwright (E2E tests)

## Project Structure

```
src/
├── components/       # React components
├── contexts/         # Auth and global state
├── hooks/           # Custom React hooks
├── lib/             # RBAC, utilities, secure storage
├── pages/           # Route pages
├── types/           # TypeScript types
└── integrations/    # Supabase client & types

supabase/
├── migrations/      # Database migrations
└── functions/       # Edge functions

docs/
└── DECISIONS.md     # Architecture decisions
```

## Roles & Permissions

### School Roles
- **Principal/Admin**: Full school management
- **Director of Studies**: Academic structure
- **HOD**: Department management
- **Teacher**: Courses, attendance, grading
- **Finance Admin**: Fees, invoices, payments
- **Admissions Officer**: Student enrollment
- **IT Admin**: Integrations, exports
- **Parent/Guardian**: View student data, pay fees
- **Student**: View timetable, grades, coursework

### System Roles
- **Platform Admin** (`platform_admin`): Business operations only
- **School Admin** (`school_admin`): Multi-institution networks

## Development

### Available Commands

```bash
npm run dev              # Start dev server (localhost:8080)
npm run build            # Build for production
npm run build:dev        # Build in development mode
npm run preview          # Preview production build
npm test                 # Run unit tests
npm run test:e2e         # Run E2E tests
npm run lint             # Run ESLint
```

### Offline Development in Cursor/VS Code

This project is optimized for offline development:

1. **Initial Setup** (requires internet):
   ```bash
   npm install
   npm run dev
   ```

2. **After first load**, the app works offline:
   - Service worker caches all static assets
   - IndexedDB stores data locally
   - Network failures handled gracefully
   - Offline indicator shows connection status

3. **Offline Features**:
   - ✅ UI works completely offline
   - ✅ Local data persistence with secure storage
   - ✅ Automatic sync when back online
   - ✅ Graceful degradation of backend features
   - ⚠️ Backend API calls will queue for retry

4. **VS Code Configuration**:
   - `.vscode/settings.json` - TypeScript, ESLint, Tailwind
   - `.vscode/extensions.json` - Recommended extensions
   - `.cursorrules` - AI assistant rules

### Environment Variables

The application requires the following environment variables to be set in a `.env` file in the project root. See the `.env.example` file for a template.

-   `VITE_SUPABASE_URL`: The URL of your Supabase project.
-   `VITE_SUPABASE_PUBLISHABLE_KEY`: The `anon` public key for your Supabase project.
-   `VITE_SUPABASE_PROJECT_ID`: The project ID of your Supabase project.

> [!IMPORTANT]
> The application will **fail to start** if these variables are not correctly configured. It does not handle missing environment variables gracefully by falling back to an offline mode.

### Troubleshooting

#### Blank Screen on Startup
This is almost always caused by missing or incorrect environment variables in your `.env` file.
1.  Ensure your `.env` file exists in the project root.
2.  Verify that the `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are correct.
3.  Restart the development server (`npm run dev`) after making changes to the `.env` file.

#### Service Worker Issues
If you see stale content after deployment:
```javascript
// In browser console
navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(reg => reg.unregister()))
location.reload()
```

#### Offline Mode Not Working
1. Load the app online at least once (to cache assets)
2. Check DevTools > Application > Service Workers (should be "activated")
3. Check browser console for errors
4. Try in incognito mode (to rule out extension conflicts)

#### Module Import Errors ("Failed to fetch dynamically imported module")
The app automatically handles this by:
- Reloading the page once to get fresh chunk names
- Retrying with exponential backoff
- If persistent, clear cache and reload

#### Backend Connection Errors
The app gracefully handles Supabase unavailability:
- Shows offline indicator
- Queues operations for sync
- Uses cached data when available
- Logs warnings (not errors) for offline API calls

For detailed setup instructions, see [SETUP.md](./SETUP.md).

## Security

### Data Isolation
- Row-Level Security (RLS) enforced at database level
- Tenant isolation via `tenant_id` scoping
- JWT authentication with proper role checks

### Important Notes
- **Platform Admin**: Can only see business metrics, NOT school academic data
- **School Admin**: Only for Group Owners managing multiple institutions
- **Standalone Principal**: Gets `admin` + `principal` roles (NOT `owner`)

## Plans & Entitlements

**Standalone Schools:**
- Free: Up to 200 students, basic features
- Basic: + Attendance, parent portal
- Standard: + Analytics, WhatsApp, integrations
- Advanced: + LTI 1.3, SSO, APIs

**Groups:**
- Starter/Growth/Enterprise: Network billing, policy templates
- Custom: Contract overrides per tenant

## Deployment

Deployed via Lovable Cloud with automatic:
- Edge function deployment
- Database migrations
- SSL certificates
- CDN distribution

## Documentation

### Project Documentation
- [`CODE-AUDIT-2025-11-08.md`](./CODE-AUDIT-2025-11-08.md) - Latest code audit & quality report
- [`README.md`](./README.md) - This file (project overview & setup)

### Technical Documentation
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) - System architecture
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) - Database design
- [`docs/operations/DEPLOYMENT_CHECKLIST.md`](docs/operations/DEPLOYMENT_CHECKLIST.md) - Deployment guide
- [`docs/operations/MONITORING_SETUP.md`](docs/operations/MONITORING_SETUP.md) - Monitoring setup
- [`docs/operations/INCIDENT_RUNBOOKS.md`](docs/operations/INCIDENT_RUNBOOKS.md) - Incident response
- [`src/tests/e2e/README.md`](src/tests/e2e/README.md) - E2E testing guide

## License

Proprietary - All rights reserved
