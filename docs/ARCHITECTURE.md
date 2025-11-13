# BrightPath School Management System - Architecture Overview

## System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │   React 18   │  │  TypeScript  │  │  Vite Build  │         │
│  │  + Hooks     │  │   Strict     │  │   Tooling    │         │
│  └──────────────┘  └──────────────┘  └──────────────┘         │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    UI LAYER                               │  │
│  │  • shadcn/ui Components                                  │  │
│  │  • Tailwind CSS Styling                                   │  │
│  │  • Responsive Design                                      │  │
│  │  • PWA Support (Service Workers)                          │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────────┐
│                      STATE MANAGEMENT LAYER                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │ React Query  │  │   Context    │  │    Local     │         │
│  │ (Server      │  │     API      │  │   Storage    │         │
│  │  State)      │  │  (Global)    │  │  (Persist)   │         │
│  └──────────────┘  └──────────────┘  └──────────────┘         │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │               OFFLINE SUPPORT LAYER                       │  │
│  │  • IndexedDB for offline storage                          │  │
│  │  • Mutation queue for offline actions                     │  │
│  │  • Background sync on reconnection                        │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────────┐
│                         API LAYER                                │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Supabase Client (Auto-generated)             │  │
│  │  • Type-safe queries                                      │  │
│  │  • Real-time subscriptions                                │  │
│  │  • Authentication                                          │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                            ↕
┌─────────────────────────────────────────────────────────────────┐
│                      BACKEND (Supabase)                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │  PostgreSQL  │  │     Auth     │  │     Edge     │         │
│  │   Database   │  │   Service    │  │  Functions   │         │
│  │  (146 tables)│  │    (JWT)     │  │  (Deno)      │         │
│  └──────────────┘  └──────────────┘  └──────────────┘         │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                  SECURITY LAYER                           │  │
│  │  • Row Level Security (RLS) - 361 policies               │  │
│  │  • Tenant isolation                                       │  │
│  │  • Role-based access control                              │  │
│  │  • Audit logging                                          │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## Core Architectural Patterns

### 1. Multi-Tenancy Architecture

**Pattern:** Row-Level Security (RLS) Based Isolation (Shared Schema Model)

**Current Implementation:** The platform currently operates on a **Shared Schema** model. All tenants share the same database schema, and data isolation is strictly enforced using a `tenant_id` column on every relevant table, backed by PostgreSQL's Row-Level Security (RLS). This is a robust, scalable, and cost-effective model suitable for the majority of use cases.

**Future Scalability:** The system is architected with `per_schema` and `per_database` isolation models in mind for future enterprise-level clients. The `platform.tenants_registry` table and `TenantResolver` are designed to support routing to different schemas, but this functionality is not yet fully implemented in the data access layer.

```typescript
// Every query automatically filtered by tenant
const { data } = await supabase
  .from('students')
  .select('*'); // RLS automatically adds: WHERE tenant_id = current_user_tenant
```

**Key Components:**
- `TenantResolver.ts` - Determines current tenant context
- RLS Policies - Enforce data isolation at database level
- Tenant-scoped queries - All data operations filtered by tenant_id

### 2. Authentication & Authorization

**Pattern:** JWT-based Auth with RBAC

```typescript
// Role hierarchy
ROLES = {
  superadmin: 1000,      // Platform-wide access
  platform_admin: 900,   // Platform management
  owner: 800,            // Tenant owner
  principal: 700,        // School head
  admin: 600,            // School admin
  // ... more roles
}
```

**Implementation:**
- `AuthContext.tsx` - Global auth state
- `useRoleHierarchy.ts` - Role comparison utilities
- `rbac.ts` - Permission checking logic
- RLS policies - Database-level enforcement

### 3. State Management Strategy

#### Server State (React Query)
```typescript
// Caching, refetching, optimistic updates
const { data, isLoading } = useQuery({
  queryKey: ['students', schoolId],
  queryFn: fetchStudents,
  staleTime: 5 * 60 * 1000, // 5 minutes
});
```

#### Global Client State (Context)
```typescript
// Auth, theme, tenant context
<AuthContext>
  <App />
</AuthContext>
```

#### Persistent State (Local Storage)
```typescript
// User preferences, offline data
secureStorage.set('preferences', data);
```

### 4. Offline-First Architecture

**Pattern:** Progressive Web App (PWA) with Offline Sync

```typescript
// Offline mutation queueing
const { mutate } = useOfflineMutation(createStudent);

mutate(studentData); // Queues if offline, executes when online
```

**Components:**
- Service Worker - Caches static assets
- IndexedDB - Stores data offline
- `useOfflineQuery.ts` - Offline-aware data fetching
- `useOfflineMutation.ts` - Queues mutations when offline
- Background sync - Syncs queue when reconnected

### 5. Data Flow Pattern

```
User Action
    ↓
Component
    ↓
Hook (useStudents, useFees, etc.)
    ↓
React Query / Offline Layer
    ↓
Supabase Client
    ↓
PostgreSQL (via RLS)
    ↓
Response
    ↓
Cache Update
    ↓
UI Re-render
```

## Directory Structure

```
src/
├── components/           # React components
│   ├── ui/              # Base UI components (shadcn)
│   ├── students/        # Student management
│   ├── fees/            # Payment/fees
│   ├── staff/           # Staff management
│   ├── timetable/       # Scheduling
│   └── ...
├── hooks/               # Custom React hooks
│   ├── useAuth.ts
│   ├── useStudents.ts
│   ├── useOfflineQuery.ts
│   └── ...
├── lib/                 # Utility libraries
│   ├── supabase-query.ts
│   ├── rbac.ts
│   ├── offlineMode.ts
│   └── ...
├── contexts/            # React contexts
│   ├── AuthContext.tsx
│   └── ...
├── integrations/        # External integrations
│   └── supabase/
│       ├── client.ts    # Auto-configured
│       └── types.ts     # Auto-generated (DO NOT EDIT)
├── pages/               # Route pages
├── types/               # TypeScript types
└── tests/               # Test files

supabase/
├── migrations/          # Database migrations (146 files)
├── functions/           # Edge functions (Deno)
└── config.toml         # Supabase config (managed)
```

## Key Technologies

### Frontend Stack
- **React 18.3** - UI framework
- **TypeScript 5.8** - Type safety
- **Vite 5.4** - Build tool
- **TailwindCSS** - Styling
- **shadcn/ui** - Component library
- **React Query** - Server state management
- **React Router v6** - Routing
- **Zod** - Schema validation

### Backend Stack
- **Supabase** - Backend-as-a-Service
  - PostgreSQL 15
  - PostgREST API
  - Realtime subscriptions
  - Edge Functions (Deno)
- **Row Level Security** - Data isolation
- **JWT Authentication** - Secure auth

### Testing Stack
- **Vitest** - Unit testing
- **Playwright** - E2E testing
- **React Testing Library** - Component testing

## Security Architecture

### Defense in Depth

**Layer 1: Network**
- HTTPS only
- CORS configured
- Rate limiting

**Layer 2: Authentication**
- JWT tokens
- Secure password hashing
- MFA support

**Layer 3: Authorization**
- Role-based access control (RBAC)
- Capability-based permissions
- Row-level security (RLS)

**Layer 4: Data**
- Encrypted at rest
- Encrypted in transit
- Audit logging

### RLS Policy Example

```sql
-- Students can only be accessed within their tenant
CREATE POLICY "Tenant isolation for students"
ON students FOR ALL
USING (
  tenant_id = auth.jwt() -> 'tenant_id'
);

-- Admins can access all students in their tenant
CREATE POLICY "Admins can manage students"
ON students FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.tenant_id = students.tenant_id
    AND profiles.role IN ('admin', 'principal', 'owner')
  )
);
```

## Performance Optimizations

### 1. Code Splitting
```typescript
// Lazy load routes
const Dashboard = lazy(() => import('./pages/Dashboard'));
```

### 2. Query Optimization
```typescript
// Select only needed columns
.select('id, name, email')

// Use composite indexes
CREATE INDEX idx_students_tenant_status
ON students(tenant_id, status)
WHERE status = 'active';
```

### 3. Caching Strategy
- React Query cache: 5-minute stale time
- Service Worker cache: Static assets
- IndexedDB: Offline data

### 4. Bundle Optimization
- Tree shaking
- Code splitting by route
- Dynamic imports
- Asset optimization

## Scalability Considerations

### Horizontal Scaling
- Stateless frontend (can deploy multiple instances)
- Supabase handles backend scaling
- CDN for static assets

### Database Scaling
- Read replicas for heavy reads
- Connection pooling
- Query optimization with indexes
- Partitioning for large tables

### Caching Layers
1. Browser cache (Service Worker)
2. React Query cache (in-memory)
3. IndexedDB (persistent offline)
4. Database query cache

## Deployment Architecture

```
┌─────────────────────────────────────┐
│         CDN (Vercel/Netlify)        │
│  • Static assets                     │
│  • Edge caching                      │
│  • Global distribution               │
└─────────────────────────────────────┘
                ↓
┌─────────────────────────────────────┐
│      Application Servers            │
│  • React SSR (optional)             │
│  • API routes                        │
└─────────────────────────────────────┘
                ↓
┌─────────────────────────────────────┐
│       Supabase Platform             │
│  • PostgreSQL cluster               │
│  • Edge Functions (global)          │
│  • Realtime service                 │
│  • Auth service                     │
└─────────────────────────────────────┘
```

## Monitoring & Observability

### Application Monitoring
- **Sentry** - Error tracking
- **prodConsole** - Production logging
- Custom metrics

### Database Monitoring
- Query performance
- Connection pooling stats
- Table size monitoring

### User Analytics
- Feature usage tracking
- Performance metrics
- User flows

## Future Architecture Improvements

### Planned Enhancements
1. **Microservices Migration** (if needed at scale)
   - Extract payment processing
   - Separate notification service
   - Dedicated reporting service

2. **Enhanced Caching**
   - Redis for session management
   - CDN caching for API responses

3. **Event-Driven Architecture**
   - Event sourcing for audit trail
   - CQRS for complex queries
   - Message queue for async processing

4. **Advanced Analytics**
   - Data warehouse integration
   - Real-time dashboards
   - ML-based insights

## Development Workflow

### Local Development
```bash
npm install          # Install dependencies
npm run dev         # Start dev server (localhost:8080)
```

### Build & Deploy
```bash
npm run typecheck   # Type checking
npm run lint        # Linting
npm run test        # Run tests
npm run build       # Production build
npm run preview     # Preview build
```

### Database Migrations
- Managed by Lovable Cloud
- Auto-applied on deployment
- Version controlled in `supabase/migrations/`

---

## Summary

BrightPath follows a modern, scalable architecture leveraging:
- **Component-based** UI with React
- **Type-safe** development with TypeScript
- **Secure-by-default** with RLS and RBAC
- **Offline-capable** PWA
- **Multi-tenant** SaaS architecture
- **Production-ready** monitoring and error handling

The architecture prioritizes **developer experience**, **security**, **performance**, and **scalability** while maintaining **code quality** and **maintainability**.

For specific implementation details, see:
- [API Documentation](./API.md)
- [Database Schema](./DATABASE_SCHEMA.md)
- [Security Guide](./SECURITY.md)

