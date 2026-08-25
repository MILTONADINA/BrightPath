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

1. **User logs in** via Supabase Auth (frontend)
2. **Supabase returns JWT** token stored in session
3. **Frontend API calls** include JWT in `Authorization: Bearer <token>` header
4. **NestJS validates JWT** using Supabase JWT secret
5. **User context** is available in controllers via `@Request()` decorator

### JWT Validation (Backend)

The `SupabaseStrategy` validates JWTs using the `SUPABASE_JWT_SECRET`:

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
- Automatically includes Supabase JWT token
- Handles token refresh on 401 errors
- Configurable timeout and retry logic

### Direct Supabase Client (`src/integrations/supabase/client.ts`)

Use for direct database access (when backend isn't needed):

```typescript
import { supabase } from '@/integrations/supabase/client';

const { data, error } = await supabase
  .from('students')
  .select('*')
  .eq('tenant_id', tenantId);
```

### Edge Functions

Use Supabase Functions SDK for Edge Functions:

```typescript
import { supabase } from '@/integrations/supabase/client';

const { data, error } = await supabase.functions.invoke('function-name', {
  body: { key: 'value' },
});
```

## Environment Variables

### Frontend (`.env.local`)

```bash
# Supabase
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
2. Check if token is being sent
3. Verify `SUPABASE_JWT_SECRET` matches Supabase project

### 403 Forbidden

1. Check user has required role
2. Verify role is in `user_roles` table
3. Check role decorator on endpoint

### Database connection issues

1. Verify `DATABASE_URL` is correct
2. Check Supabase project is active
3. Run health check: `GET /health/db`
