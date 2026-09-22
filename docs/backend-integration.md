# Backend Integration Guide

This document describes how the frontend and backend are integrated in BrightPath.

## Architecture Overview

```
┌─────────────────────┐     ┌─────────────────────┐     ┌─────────────────────┐
│                     │     │                     │     │                     │
│   React Frontend    │────▶│   NestJS Backend    │────▶│     Supabase        │
│   (Vite + React)    │     │   (API Server)      │     │   (Auth + DB)       │
│                     │     │                     │     │                     │
└─────────────────────┘     └─────────────────────┘     └─────────────────────┘
         │                           │                           │
         │                           │                           │
         ▼                           ▼                           ▼
    Port 5173                   Port 3000                 Supabase Cloud
   (Development)              (API Endpoints)           (PostgreSQL + Auth)
```

## Authentication Flow

Authentication has one server authorization model but two approved credential
intake paths:

1. **Portal/PWA:** the browser calls same-origin, versioned NestJS auth
   endpoints. NestJS performs the Supabase Auth exchange/refresh and returns
   only an opaque `__Host-bp_session` HttpOnly cookie. Unsafe requests also
   carry the session-bound CSRF header. Browser JavaScript never receives a
   Supabase access or refresh token.
2. **Flutter/authorized non-browser clients:** the native client may establish
   and refresh a Supabase Auth session, keeps provider tokens only in platform
   secure storage, and sends the short-lived access token to NestJS as
   `Authorization: Bearer <token>`.
3. **NestJS:** accepts exactly one approved credential form, rejects a request
   carrying both cookie and Bearer credentials, and derives one canonical
   principal before revalidating current user, tenant, organization, role,
   subscription, MFA, and revocation state.

The portal currently uses direct Supabase Auth and persists its session in
browser `localStorage`. That is an ADR-005 migration non-conformance and release
blocker, not a second permitted production design.

### JWT Validation (Backend)

The implemented native-Bearer branch currently uses `SupabaseStrategy`. This
snippet describes that branch only; it is not the complete portal target:

```typescript
// backend/src/auth/supabase.strategy.ts
@Injectable()
export class SupabaseStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.SUPABASE_JWT_SECRET,
    });
  }
}
```

## API Clients

### Primary API Client (`src/lib/backend-api.ts`)

Use this for all backend API calls:

```typescript
import { backendApi } from '@/lib/backend-api';

// GET request
const { data } = await backendApi.get('/students');

// POST request
const { data } = await backendApi.post('/students', { name: 'John' });

// PATCH request
const { data } = await backendApi.patch(`/students/${id}`, updates);

// DELETE request
await backendApi.delete(`/students/${id}`);
```

Features:
- Portal/PWA target: sends same-origin cookie credentials and the current
  session-bound CSRF value for unsafe requests; it never reads or attaches a
  provider token
- Flutter: attaches its short-lived Supabase Bearer token through the generated
  Dart SDK interceptor
- Handles the surface-appropriate expired-session response without granting
  authority from cached client state
- Configurable timeout and retry logic

### Direct Supabase Business Clients Are Prohibited

Clients must not use PostgREST, database RPC, Edge Functions, Realtime, or a
general Storage SDK for application records or business effects. Add or extend
a validated NestJS endpoint and regenerate the OpenAPI clients instead.

The narrow data-plane exception is a byte transfer to the exact short-lived,
one-purpose Storage capability returned by an authorized NestJS reservation.
The client cannot choose the bucket/path or perform metadata/business calls and
must confirm the result through NestJS. Direct provider Auth is limited to
Flutter/explicitly authorized non-browser clients; portal identity operations
are mediated by the BFF.

## Environment Variables

### Frontend (`.env.local`)

```bash
# Transitional portal Auth variables — remove from the browser bundle when
# ADR-005 migration completes; never use them for business data
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key

# Backend API
VITE_API_BASE_URL=http://localhost:3000
```

### Backend (`.env`)

```bash
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_JWT_SECRET=your-jwt-secret

# Database (if using Prisma)
DATABASE_URL=postgresql://...

# Server
PORT=3000
FRONTEND_URL=http://localhost:5173
```

## Backend Endpoints

### API Routes

| Route | Method | Description | Auth Required |
|-------|--------|-------------|---------------|
| `/health` | GET | Basic health check | No |
| `/health/db` | GET | Database connectivity check | No |
| `/students` | GET | List all students | Yes |
| `/students/:id` | GET | Get student by ID | Yes |
| `/students` | POST | Create student | Yes (Admin/Teacher) |
| `/students/:id` | PATCH | Update student | Yes (Admin/Teacher) |
| `/students/:id` | DELETE | Delete student | Yes (Admin) |
| `/academic/years` | GET | List academic years | Yes |
| `/academic/terms` | GET | List terms | Yes |
| `/classes` | GET | List classes | Yes |
| `/attendance/records` | GET | List attendance | Yes |
| `/attendance/stats/*` | GET | Attendance statistics | Yes |

### API contract

The NestJS REST API and its generated OpenAPI document are the canonical
contract. Do not add an auxiliary server that calls Supabase business tables
directly; new application flows belong in validated NestJS DTOs/controllers and
must be reflected in `backend/openapi.json`.

## Role-Based Access Control

### Available Roles

| Role | Description |
|------|-------------|
| `platform_admin` | Full platform access |
| `owner` | School owner/organization admin |
| `school_admin` | School-level administrator |
| `admin` | General administrator |
| `principal` | School principal |
| `hod` | Head of Department |
| `exam_officer` | Exam management |
| `finance` | Financial operations |
| `teacher` | Teaching staff |
| `librarian` | Library management |
| `student` | Student access |
| `parent` | Parent/guardian access |

### Using Roles in Controllers

The class name below reflects the current Bearer implementation. ADR-005
requires this protected boundary to be composed behind the canonical
BFF-session/native-Bearer principal before portal release; controllers must not
derive authority directly from raw JWT claims.

```typescript
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsController {
  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAll() {
    return this.studentsService.findAll();
  }
}
```

## Error Handling

### Backend Errors

NestJS returns standardized error responses:

```json
{
  "statusCode": 401,
  "message": "Unauthorized",
  "error": "Unauthorized"
}
```

### Frontend Handling

```typescript
try {
  const { data } = await backendApi.get('/students');
} catch (error) {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) {
      // Session expired - handled by interceptor
    } else if (error.response?.status === 403) {
      toast.error('You do not have permission');
    } else {
      toast.error('An error occurred');
    }
  }
}
```

## Health Checks

### Using the Health Hook

```typescript
import { useBackendHealth } from '@/hooks/use-backend-health';

function MyComponent() {
  const { isHealthy, isOffline, latency } = useBackendHealth();

  if (isOffline) {
    return <OfflineBanner />;
  }

  return <div>Connected ({latency}ms)</div>;
}
```

### Connection Quality

```typescript
import { useConnectionQuality } from '@/hooks/use-backend-health';

function ConnectionIndicator() {
  const { quality, averageLatency } = useConnectionQuality();
  
  // quality: 'excellent' | 'good' | 'fair' | 'poor' | 'offline'
  return <QualityBadge quality={quality} />;
}
```

## Offline Support

The app includes offline-first capabilities:

1. **Service Worker** caches static assets
2. **React Query** caches API responses
3. **Offline Mode** detection via `useIsOnline()` hook
4. **Background Sync** queues operations when offline

```typescript
import { useIsOnline } from '@/lib/offlineMode';

function MyComponent() {
  const isOnline = useIsOnline();
  
  if (!isOnline) {
    return <OfflineMessage />;
  }
}
```

## Running the Stack

### Development

```bash
# Terminal 1: Frontend
npm run dev

# Terminal 2: Backend
cd backend
npm run start:dev
```

### Production

```bash
# Build frontend
npm run build

# Build backend
cd backend
npm run build

# Run backend
npm run start:prod
```

## Troubleshooting

### "Failed to fetch" errors

1. Check if backend is running on port 3000
2. Verify CORS is properly configured
3. Check network tab for actual error

### 401 Unauthorized

1. Verify user is logged in
2. Portal/PWA: verify same-origin routing, BFF cookie attributes, server session,
   Origin/Fetch Metadata, and CSRF state; do not inspect or add a browser JWT
3. Flutter: verify a non-expired Bearer token is supplied from secure storage
4. Verify backend provider-validation and current-authority configuration

### 403 Forbidden

1. Check user has required role
2. Verify role is in `user_roles` table
3. Check role decorator on endpoint

### Database connection issues

1. Verify `DATABASE_URL` is correct
2. Check Supabase project is active
3. Run health check: `GET /health/db`
