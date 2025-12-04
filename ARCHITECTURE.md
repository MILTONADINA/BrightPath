# Architecture

BrightPath is a modern, multi-tenant school management system built with React, TypeScript, and Supabase.

## High-Level Architecture

```
┌─────────────────────────────────────┐
│         React Frontend (PWA)         │
│  • React 18 + TypeScript             │
│  • Vite Build Tool                  │
│  • Tailwind CSS + shadcn/ui         │
│  • Offline Support (Service Worker)  │
│  • IndexedDB for Local Storage       │
└─────────────────────────────────────┘
                ↕ HTTPS
┌─────────────────────────────────────┐
│         Supabase Backend            │
│  • PostgreSQL Database              │
│  • PostgREST API                    │
│  • Edge Functions (Deno)            │
│  • Realtime Subscriptions           │
│  • Authentication (JWT)               │
│  • Row-Level Security (RLS)          │
└─────────────────────────────────────┘
```

## Core Principles

1. **Multi-Tenancy** - Row-Level Security (RLS) based isolation
2. **Offline-First** - PWA with IndexedDB and service workers
3. **Type Safety** - TypeScript strict mode throughout
4. **Security by Default** - RLS policies, RBAC, audit logging
5. **Performance** - Code splitting, lazy loading, caching

## Technology Stack

### Frontend
- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling
- **shadcn/ui** - Component library
- **React Query** - Server state management
- **React Router** - Routing
- **Service Workers** - Offline support

### Backend
- **Supabase** - Backend-as-a-Service
  - **PostgreSQL** - Database
  - **PostgREST** - RESTful API
  - **Edge Functions** - Serverless functions
  - **Realtime** - WebSocket subscriptions
  - **Auth** - Authentication & authorization
  - **Storage** - File storage

### Testing
- **Vitest** - Unit/integration tests
- **Playwright** - E2E tests
- **jest-axe** - Accessibility tests
- **React Testing Library** - Component tests

## System Architecture

### Frontend Architecture

```
src/
├── components/        # Reusable UI components
│   ├── ui/           # shadcn/ui components
│   ├── dashboard/    # Dashboard components
│   ├── finance/      # Finance components
│   └── ...
├── pages/            # Page components
├── hooks/            # Custom React hooks
│   ├── useStudents.ts
│   ├── useFees.ts
│   └── ...
├── lib/              # Utility libraries
│   ├── supabase/     # Supabase client
│   ├── offline/      # Offline sync
│   └── ...
├── routes/           # Route definitions
├── contexts/         # React contexts
│   └── AuthContext.tsx
├── types/            # TypeScript types
└── tests/            # Test files
```

### Backend Architecture

```
supabase/
├── migrations/       # Database migrations
├── functions/        # Edge Functions
└── config.toml       # Supabase config
```

## Data Flow

```
User Action
    ↓
React Component
    ↓
Custom Hook (useStudents, useFees, etc.)
    ↓
React Query / Offline Layer
    ↓
Supabase Client
    ↓
PostgREST API
    ↓
PostgreSQL (via RLS)
    ↓
Response
    ↓
Cache Update
    ↓
UI Update
```

## Multi-Tenancy

### Shared Schema Model

- **Single Database** - All tenants share the same PostgreSQL database
- **Shared Tables** - All tenants share the same table structures
- **Tenant ID Column** - Every table includes `tenant_id` for isolation
- **RLS Policies** - Database-level policies enforce tenant isolation

### Tenant Isolation

```sql
-- Example RLS Policy
CREATE POLICY "Tenant isolation for students"
ON students FOR ALL
USING (
  tenant_id = auth.jwt() -> 'tenant_id'
);
```

### Tenant Hierarchy

```
Organization (tenant)
  └── School 1
  └── School 2
  └── School 3
```

## Offline Support

### Service Worker

- Caches static assets
- Intercepts network requests
- Serves cached content when offline

### IndexedDB

- Stores application data locally
- Encrypted sensitive data
- Syncs when online

### Mutation Queue

- Queues operations when offline
- Syncs when connection restored
- Handles conflicts

## Security Architecture

### Defense in Depth

1. **Network Layer** - HTTPS, CORS, rate limiting
2. **Authentication** - JWT tokens, password hashing
3. **Authorization** - RBAC, capability-based permissions
4. **Data Layer** - RLS policies, encryption
5. **Application** - Input validation, XSS prevention

### Row-Level Security (RLS)

- 361 RLS policies across 146 tables
- Tenant isolation enforced at database level
- Role-based access control
- Audit logging

## Performance Optimizations

### Code Splitting

```typescript
// Lazy load routes
const Dashboard = lazy(() => import('./pages/Dashboard'));
```

### Caching Strategy

- **React Query** - Server state caching
- **Service Worker** - Static asset caching
- **IndexedDB** - Local data caching

### Bundle Optimization

- Tree shaking
- Minification
- Compression
- Initial bundle < 500KB

## State Management

### Server State

- **React Query** - Data fetching, caching, synchronization
- **Custom Hooks** - Abstraction over React Query

### Client State

- **React Context** - Global state (Auth, Theme)
- **Local State** - Component state (useState)

### Offline State

- **IndexedDB** - Persistent storage
- **Mutation Queue** - Offline operations

## API Architecture

### PostgREST API

- Auto-generated REST API from database schema
- Type-safe with TypeScript
- Filtered by RLS policies

### Edge Functions

- Serverless functions (Deno runtime)
- Payment processing
- Communication services
- Background jobs

## Database Schema

- **146 tables** organized by functional modules
- **361 RLS policies** for security
- **50+ indexes** for performance
- **40+ migrations** for version control

See [Database Schema](docs/technical/DATABASE-SCHEMA.md) for details.

## Deployment Architecture

### Frontend

- **Static Site** - Built with Vite
- **CDN** - Served via CDN (Vercel/Netlify)
- **PWA** - Service worker for offline

### Backend

- **Supabase Cloud** - Managed PostgreSQL, API, Auth
- **Edge Functions** - Serverless functions
- **Storage** - File storage

## Scalability

### Horizontal Scaling

- Frontend: CDN distribution
- Backend: Supabase handles scaling
- Database: PostgreSQL scaling via Supabase

### Vertical Scaling

- Database: Upgrade Supabase plan
- Edge Functions: Increase concurrency
- Storage: Increase storage limits

## Monitoring & Observability

- **Error Tracking** - Sentry integration
- **Performance** - Web Vitals
- **Audit Logs** - Complete audit trail
- **Analytics** - User behavior tracking

## Additional Resources

For detailed technical documentation, see [docs/technical/](docs/technical/):
- [System Design](docs/technical/SYSTEM-DESIGN.md)
- [Frontend Architecture](docs/technical/FRONTEND-ARCHITECTURE.md)
- [Backend Architecture](docs/technical/BACKEND-ARCHITECTURE.md)
- [Database Schema](docs/technical/DATABASE-SCHEMA.md)
- [Multi-Tenancy](docs/technical/MULTI-TENANCY.md)

---

**Last Updated:** 2025-01-XX

