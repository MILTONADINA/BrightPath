# SchoolHub Architecture

This document provides a technical deep-dive into SchoolHub's architecture, design decisions, and data flows.

---

## 📋 Table of Contents

- [System Overview](#system-overview)
- [Technology Stack](#technology-stack)
- [Architecture Patterns](#architecture-patterns)
- [Data Model](#data-model)
- [Security Architecture](#security-architecture)
- [API Design](#api-design)
- [Frontend Architecture](#frontend-architecture)
- [Backend Architecture](#backend-architecture)
- [Performance Optimizations](#performance-optimizations)
- [Deployment Architecture](#deployment-architecture)

---

## 🏗 System Overview

SchoolHub is a **multi-tenant SaaS platform** built on a **serverless architecture** with a **React frontend** and **Lovable Cloud (Supabase) backend**.

### Key Characteristics
- **Multi-tenant**: Each school is isolated with Row-Level Security (RLS)
- **Serverless**: No server management, auto-scaling edge functions
- **Offline-first**: Progressive Web App (PWA) with offline support
- **Real-time**: WebSocket connections for live updates
- **API-first**: RESTful + real-time subscriptions

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         USERS                               │
│  (Principals, Teachers, Parents, Students, Admins)          │
└────────────────┬────────────────────────────────────────────┘
                 │
                 │ HTTPS
                 │
┌────────────────▼────────────────────────────────────────────┐
│                    CDN / EDGE NETWORK                       │
│              (Lovable, Vercel, Cloudflare)                  │
└────────────────┬────────────────────────────────────────────┘
                 │
                 │
┌────────────────▼────────────────────────────────────────────┐
│                  FRONTEND (React SPA)                       │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  • React 18 + TypeScript                            │   │
│  │  • TanStack Query (data fetching)                   │   │
│  │  • React Router (navigation)                        │   │
│  │  • Tailwind CSS (styling)                           │   │
│  │  • PWA (offline support)                            │   │
│  └─────────────────────────────────────────────────────┘   │
└────────────────┬────────────────────────────────────────────┘
                 │
                 │ REST + WebSockets
                 │
┌────────────────▼────────────────────────────────────────────┐
│            LOVABLE CLOUD (Supabase Backend)                 │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  API GATEWAY                                         │  │
│  │  • JWT Authentication                                │  │
│  │  • Rate Limiting                                     │  │
│  │  • Request Validation                                │  │
│  └──────────────┬───────────────────────────────────────┘  │
│                 │                                           │
│  ┌──────────────▼───────────────────────────────────────┐  │
│  │  EDGE FUNCTIONS (Serverless)                         │  │
│  │  • send-email       • generate-pdf-report            │  │
│  │  • send-sms         • initiate-mpesa-payment         │  │
│  │  • send-whatsapp    • process-subscription-dunning   │  │
│  └──────────────┬───────────────────────────────────────┘  │
│                 │                                           │
│  ┌──────────────▼───────────────────────────────────────┐  │
│  │  DATABASE (PostgreSQL)                               │  │
│  │  • Multi-tenant data (tenant_id isolation)           │  │
│  │  • Row-Level Security (RLS)                          │  │
│  │  • Triggers & Functions                              │  │
│  │  • Full-text search                                  │  │
│  └──────────────┬───────────────────────────────────────┘  │
│                 │                                           │
│  ┌──────────────▼───────────────────────────────────────┐  │
│  │  STORAGE (Object Storage)                            │  │
│  │  • Student photos                                    │  │
│  │  • PDF reports                                       │  │
│  │  • Document uploads                                  │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  REALTIME (WebSocket Server)                         │  │
│  │  • Live notifications                                │  │
│  │  • Presence tracking                                 │  │
│  │  • Database change subscriptions                     │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                 │
                 │ External APIs
                 │
┌────────────────▼────────────────────────────────────────────┐
│              EXTERNAL INTEGRATIONS                          │
│  • M-Pesa (Safaricom)                                       │
│  • Resend (Email)                                           │
│  • Africa's Talking (SMS)                                   │
│  • WhatsApp Business API                                    │
└─────────────────────────────────────────────────────────────┘
```

---

## 🛠 Technology Stack

### Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.3+ | UI framework |
| TypeScript | 5.0+ | Type safety |
| Vite | 5.0+ | Build tool & dev server |
| TanStack Query | 5.x | Data fetching & caching |
| React Router | 6.x | Client-side routing |
| Tailwind CSS | 3.x | Utility-first CSS |
| shadcn/ui | Latest | Accessible UI components |
| Recharts | 2.x | Charts & graphs |
| date-fns | 3.x | Date manipulation |
| Zod | 3.x | Schema validation |
| React Hook Form | 7.x | Form handling |

### Backend (Lovable Cloud / Supabase)
| Technology | Purpose |
|------------|---------|
| PostgreSQL 15+ | Relational database |
| PostgREST | Auto-generated REST API |
| Deno Runtime | Edge functions runtime |
| JWT | Authentication tokens |
| Row-Level Security | Multi-tenant isolation |
| pg_cron | Scheduled jobs |

### DevOps & Testing
| Technology | Purpose |
|------------|---------|
| Vitest | Unit & integration tests |
| Playwright | E2E testing |
| GitHub Actions | CI/CD |
| Lovable | Deployment platform |

---

## 🏛 Architecture Patterns

### 1. Multi-Tenancy Pattern
**Strategy**: Shared database, isolated by `tenant_id`

```sql
-- Every table has a tenant_id
CREATE TABLE students (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  -- ...
);

-- RLS ensures tenant isolation
CREATE POLICY "tenant_isolation" ON students
  FOR ALL USING (tenant_id = auth.jwt()->>'tenant_id');
```

**Benefits**:
- ✅ Cost-effective (single database)
- ✅ Easy maintenance
- ✅ Secure (database-level isolation)

**Trade-offs**:
- ⚠️ Shared resources (mitigated by connection pooling)
- ⚠️ Schema changes affect all tenants

### 2. Serverless Functions Pattern
**Strategy**: Edge functions for backend logic

```typescript
// supabase/functions/send-email/index.ts
serve(async (req) => {
  const { to, subject, body } = await req.json();
  
  // Business logic runs on-demand
  const result = await resend.emails.send({ to, subject, html: body });
  
  return new Response(JSON.stringify(result), {
    headers: { 'Content-Type': 'application/json' }
  });
});
```

**Benefits**:
- ✅ Auto-scaling
- ✅ Pay-per-use
- ✅ No server management

### 3. Offline-First Pattern
**Strategy**: Service Worker + IndexedDB

```typescript
// PWA setup
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
}

// Cache-first strategy
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then(response => response || fetch(event.request))
  );
});
```

### 4. Optimistic Updates Pattern
**Strategy**: Update UI immediately, rollback on error

```typescript
const mutation = useMutation({
  mutationFn: updateStudent,
  onMutate: async (newData) => {
    // Cancel outgoing refetches
    await queryClient.cancelQueries({ queryKey: ['students'] });
    
    // Snapshot current data
    const previous = queryClient.getQueryData(['students']);
    
    // Optimistically update
    queryClient.setQueryData(['students'], (old) => [...old, newData]);
    
    return { previous };
  },
  onError: (err, newData, context) => {
    // Rollback on error
    queryClient.setQueryData(['students'], context.previous);
  },
});
```

---

## 📊 Data Model

### Core Entities

```mermaid
erDiagram
    TENANTS ||--o{ STUDENTS : has
    TENANTS ||--o{ STAFF : employs
    TENANTS ||--o{ COURSES : offers
    TENANTS ||--o{ INVOICES : generates
    
    STUDENTS ||--o{ ENROLLMENTS : enrolled_in
    STUDENTS ||--o{ GRADES : receives
    STUDENTS ||--o{ ATTENDANCE : records
    STUDENTS ||--o{ PAYMENTS : makes
    
    COURSES ||--o{ ENROLLMENTS : has
    COURSES ||--o{ GRADES : grades_for
    COURSES }|--|| STAFF : taught_by
    
    STAFF ||--o{ ATTENDANCE : marks
    
    INVOICES ||--o{ PAYMENTS : paid_by
```

### Key Tables

#### Tenants (Schools)
```sql
CREATE TABLE tenants (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  country_code TEXT,
  settings JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

#### Students
```sql
CREATE TABLE students (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  admission_number TEXT UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  date_of_birth DATE,
  gender TEXT,
  parent_contact JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Multi-tenant isolation
CREATE POLICY tenant_isolation ON students
  FOR ALL USING (tenant_id = auth.jwt()->>'tenant_id');
```

#### Enrollments
```sql
CREATE TABLE enrollments (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  student_id UUID REFERENCES students(id),
  course_id UUID REFERENCES courses(id),
  academic_year_id UUID REFERENCES academic_years(id),
  status TEXT DEFAULT 'active'
);
```

#### Grades
```sql
CREATE TABLE grades (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  student_id UUID REFERENCES students(id),
  course_id UUID REFERENCES courses(id),
  assessment_id UUID REFERENCES assessments(id),
  score NUMERIC,
  max_score NUMERIC,
  grade_letter TEXT,
  status TEXT DEFAULT 'draft',
  created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 🔒 Security Architecture

### 1. Authentication Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant Supabase Auth
    participant Database
    
    User->>Frontend: Enter credentials
    Frontend->>Supabase Auth: signIn(email, password)
    Supabase Auth->>Database: Validate user
    Database-->>Supabase Auth: User data
    Supabase Auth-->>Frontend: JWT token + session
    Frontend->>Frontend: Store token (httpOnly cookie)
    Frontend->>Database: API calls (with JWT)
    Database->>Database: Validate JWT & RLS
    Database-->>Frontend: Data (filtered by tenant)
```

### 2. Row-Level Security (RLS)

Every table uses RLS policies:

```sql
-- Enable RLS
ALTER TABLE students ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see students in their tenant
CREATE POLICY "tenant_isolation" ON students
  FOR SELECT
  USING (tenant_id = auth.jwt()->>'tenant_id');

-- Policy: Only teachers can add students
CREATE POLICY "teachers_insert_students" ON students
  FOR INSERT
  WITH CHECK (
    auth.jwt()->>'role' IN ('principal', 'teacher')
    AND tenant_id = auth.jwt()->>'tenant_id'
  );
```

### 3. Role-Based Access Control (RBAC)

```typescript
// lib/permissions.ts
export const PERMISSIONS = {
  'principal': ['*'], // All permissions
  'teacher': ['read:students', 'write:grades', 'write:attendance'],
  'parent': ['read:own_student'],
  'student': ['read:own_data'],
};

// Check permission
export function hasPermission(user: User, permission: string): boolean {
  const userPermissions = PERMISSIONS[user.role] || [];
  return userPermissions.includes(permission) || userPermissions.includes('*');
}
```

### 4. API Security

```typescript
// Rate limiting
import { RateLimiter } from '@/lib/rateLimiter';

const limiter = new RateLimiter({
  max: 100, // 100 requests
  window: 60000, // per minute
});

// Edge function security
serve(async (req) => {
  // CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  
  // Rate limiting
  const ip = req.headers.get('x-forwarded-for');
  if (!limiter.check(ip)) {
    return new Response('Too Many Requests', { status: 429 });
  }
  
  // JWT validation (automatic in Supabase)
  const jwt = req.headers.get('authorization')?.replace('Bearer ', '');
  // ...
});
```

---

## 🔌 API Design

### REST API
Auto-generated by PostgREST from database schema:

```typescript
// GET /students?tenant_id=eq.123&select=*
const { data } = await supabase
  .from('students')
  .select('*')
  .eq('tenant_id', tenantId);

// POST /students
const { data } = await supabase
  .from('students')
  .insert({ name: 'John Doe', tenant_id: tenantId });

// PATCH /students?id=eq.456
const { data } = await supabase
  .from('students')
  .update({ name: 'Jane Doe' })
  .eq('id', studentId);
```

### Real-time Subscriptions

```typescript
// Subscribe to new notifications
const channel = supabase
  .channel('notifications')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'notifications',
    filter: `recipient_id=eq.${userId}`
  }, (payload) => {
    console.log('New notification:', payload.new);
  })
  .subscribe();
```

### Edge Functions

```typescript
// Call edge function from frontend
const { data, error } = await supabase.functions.invoke('send-email', {
  body: {
    to: 'parent@example.com',
    subject: 'Grade Report',
    body: '<h1>Your child\'s report...</h1>'
  }
});
```

---

## 🎨 Frontend Architecture

### Component Structure

```
src/components/
├── students/              # Feature-specific components
│   ├── StudentCard.tsx
│   ├── StudentDialog.tsx
│   ├── StudentList.tsx
│   └── index.ts          # Barrel export
├── shared/               # Reusable components
│   ├── Button.tsx
│   ├── Modal.tsx
│   └── DataTable.tsx
└── ui/                   # Base UI (shadcn)
    ├── button.tsx
    ├── card.tsx
    └── dialog.tsx
```

### State Management Strategy

**No global state library** (Redux, Zustand) - use:

1. **Server state**: TanStack Query
   ```typescript
   const { data: students } = useQuery({
     queryKey: ['students', tenantId],
     queryFn: () => fetchStudents(tenantId)
   });
   ```

2. **URL state**: React Router
   ```typescript
   const [searchParams] = useSearchParams();
   const filter = searchParams.get('filter');
   ```

3. **Local state**: `useState`
   ```typescript
   const [isOpen, setIsOpen] = useState(false);
   ```

4. **Shared state**: React Context (sparingly)
   ```typescript
   <AuthProvider>
     <TenantProvider>
       <App />
     </TenantProvider>
   </AuthProvider>
   ```

### Custom Hooks Pattern

```typescript
// hooks/useStudents.ts
export function useStudents(tenantId: string) {
  const queryClient = useQueryClient();
  
  const query = useQuery({
    queryKey: ['students', tenantId],
    queryFn: () => fetchStudents(tenantId),
  });
  
  const addMutation = useMutation({
    mutationFn: addStudent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students', tenantId] });
    },
  });
  
  return {
    students: query.data,
    isLoading: query.isLoading,
    addStudent: addMutation.mutate,
  };
}
```

---

## ⚙️ Backend Architecture

### Edge Functions Structure

```
supabase/functions/
├── send-email/
│   └── index.ts          # Email sending logic
├── send-sms/
│   └── index.ts          # SMS via Africa's Talking
├── initiate-mpesa-payment/
│   └── index.ts          # M-Pesa STK Push
├── mpesa-callback/
│   └── index.ts          # M-Pesa webhook handler
├── generate-pdf-report/
│   └── index.ts          # PDF generation
└── _shared/              # Shared utilities
    ├── db.ts
    └── auth.ts
```

### Database Functions

```sql
-- Compute mean scores for a term
CREATE OR REPLACE FUNCTION compute_mean_scores(p_term_id UUID)
RETURNS void AS $$
BEGIN
  -- Update class mean scores
  UPDATE class_sections cs
  SET mean_score = (
    SELECT AVG(g.score)
    FROM grades g
    JOIN enrollments e ON e.student_id = g.student_id
    WHERE e.class_section_id = cs.id
      AND g.term_id = p_term_id
  );
END;
$$ LANGUAGE plpgsql;
```

### Triggers

```sql
-- Auto-update timestamp on record change
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_students_updated_at
  BEFORE UPDATE ON students
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();
```

---

## ⚡ Performance Optimizations

### 1. Query Optimization
- **Indexes on foreign keys**
- **Composite indexes** for common queries
- **Materialized views** for analytics

```sql
-- Index for tenant queries
CREATE INDEX idx_students_tenant ON students(tenant_id);

-- Composite index for enrollment lookups
CREATE INDEX idx_enrollments_student_course 
  ON enrollments(student_id, course_id);
```

### 2. Frontend Optimizations
- **Code splitting** (React.lazy)
- **Image optimization** (lazy loading)
- **Bundle analysis** (Vite rollup)
- **Memoization** (React.memo, useMemo)

```typescript
// Lazy load pages
const Analytics = lazy(() => import('./pages/Analytics'));

// Image lazy loading
<img loading="lazy" src={studentPhoto} />

// Memoize expensive calculations
const sortedStudents = useMemo(
  () => students.sort((a, b) => a.name.localeCompare(b.name)),
  [students]
);
```

### 3. Caching Strategy
- **TanStack Query cache** (5 min default)
- **CDN caching** (static assets)
- **Service Worker cache** (offline support)

---

## 🚀 Deployment Architecture

### Continuous Deployment

```mermaid
graph LR
    A[Git Push] --> B[GitHub]
    B --> C[Lovable CI/CD]
    C --> D[Run Tests]
    D --> E{Tests Pass?}
    E -->|Yes| F[Build Frontend]
    E -->|No| G[Notify Developer]
    F --> H[Deploy to CDN]
    H --> I[Deploy Edge Functions]
    I --> J[Run Migrations]
    J --> K[Live]
```

### Production Stack
- **Frontend**: Lovable CDN / Vercel
- **Backend**: Lovable Cloud (Supabase)
- **Database**: PostgreSQL (managed)
- **Storage**: S3-compatible object storage
- **Monitoring**: Built-in Supabase monitoring

---

## 📈 Scalability Considerations

### Database Scaling
- **Connection pooling** (PgBouncer)
- **Read replicas** (if needed)
- **Partitioning** (by tenant for large datasets)

### Frontend Scaling
- **CDN edge locations** (global distribution)
- **Asset compression** (Brotli)
- **Tree shaking** (remove unused code)

### Backend Scaling
- **Serverless auto-scaling** (edge functions)
- **Rate limiting** per tenant
- **Query timeouts** (prevent long-running queries)

---

This architecture is designed to scale from 10 schools to 10,000+ schools while maintaining security, performance, and maintainability.
