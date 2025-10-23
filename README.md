# SchoolHub - Multi-Tenant School Management System

A comprehensive, mobile-first school management platform built for African educational institutions.

## Quick Start

### Prerequisites
- Node.js 18+
- A code editor (VS Code recommended)

### Installation

1. **Clone & install:**
   ```bash
   git clone <your-repo-url>
   cd schoolhub
   npm install
   ```

2. **Start development:**
   ```bash
   npm run dev
   ```

3. **Open browser:**
   Navigate to `http://localhost:8080`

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
npm run dev              # Start dev server
npm run build            # Build for production
npm test                 # Run unit tests
npm run test:e2e         # Run E2E tests
```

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

For comprehensive documentation, see the `docs/` directory:
- [Project Status](docs/STATUS.md) - Current status and quick links
- [Architecture Guide](docs/ARCHITECTURE.md) - System architecture and patterns
- [Decisions Log](docs/DECISIONS.md) - Key architectural decisions
- [Production Status](docs/PRODUCTION_STATUS.md) - Deployment readiness
- [RBAC Guide](docs/CAPABILITY_BASED_RBAC.md) - Role-based access control

## License

Proprietary - All rights reserved
