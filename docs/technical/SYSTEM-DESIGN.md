# System Design

## Overview

BrightPath is a comprehensive school management system designed for African schools with multi-tenancy, offline support, and local payment integrations.

## Design Principles

### 1. Multi-Tenancy
- **Shared Schema Model** - All tenants share the same database schema
- **Row-Level Security (RLS)** - Data isolation enforced at database level
- **Tenant ID Filtering** - Every query automatically filtered by `tenant_id`

### 2. Offline-First
- **Progressive Web App (PWA)** - Works offline with service workers
- **IndexedDB Storage** - Local data persistence
- **Mutation Queue** - Queues operations when offline, syncs when online
- **Background Sync** - Automatic synchronization on reconnection

### 3. Security by Default
- **Defense in Depth** - Multiple security layers
- **Row-Level Security** - Database-level access control
- **Role-Based Access Control (RBAC)** - Application-level permissions
- **Audit Logging** - Complete audit trail for all operations

### 4. Performance
- **Code Splitting** - Lazy loading by route
- **Query Optimization** - Efficient database queries with indexes
- **Caching Strategy** - Multi-layer caching (React Query, Service Worker, IndexedDB)
- **Bundle Optimization** - Tree shaking, minification, compression

## System Components

### Frontend Layer
- React components with TypeScript
- State management (React Query + Context)
- Offline support (Service Worker + IndexedDB)
- UI components (shadcn/ui + Tailwind CSS)

### Backend Layer
- Supabase PostgreSQL database
- PostgREST RESTful API
- Edge Functions for serverless operations
- Realtime subscriptions for live updates

### Security Layer
- JWT authentication
- RLS policies (361 policies)
- RBAC permissions
- Audit logging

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
PostgreSQL (via RLS)
    ↓
Response
    ↓
Cache Update
    ↓
UI Re-render
```

## Scalability

- **Horizontal Scaling** - Stateless frontend, multiple instances
- **Database Scaling** - Supabase handles scaling automatically
- **CDN Distribution** - Static assets served via CDN
- **Connection Pooling** - Efficient database connections

For detailed component architecture, see [FRONTEND-ARCHITECTURE.md](FRONTEND-ARCHITECTURE.md) and [BACKEND-ARCHITECTURE.md](BACKEND-ARCHITECTURE.md).

