# API Contracts Documentation
**BrightPath / SchoolHub Africa - Backend API Specification**

**Date:** 2025-01-27  
**Version:** v1  
**Status:** UNDER DEVELOPMENT

> **Authority notice:** This file contains a historical endpoint inventory.
> Current client/backend and session requirements are governed by
> `INV-CONTRACT-012`, `API_DESIGN_SPEC.md`, and ADR-005. Any direct Supabase
> business call shown as old/current evidence below is prohibited and is not an
> implementation option.

---

## API Versioning Strategy

### Base URL Structure
```
Production: https://api.brightpath.africa/v1
Development: http://localhost:3000/v1
```

### Versioning Approach
- **URL Path Versioning**: `/api/v1/endpoint`
- **Version Support**: Major versions maintained for 12 months
- **Breaking Changes**: Only in new major versions
- **Deprecation**: 6-month notice for deprecations

---

## Authentication & Authorization

### Authentication Model
- **Portal/PWA**: same-origin NestJS BFF; opaque `__Host-bp_session` HttpOnly
  cookie plus session-bound CSRF header on unsafe methods; no provider token in
  browser JavaScript
- **Flutter/authorized non-browser**: short-lived Supabase JWT in
  `Authorization: Bearer <token>`, retained only in platform secure storage
- **Backend**: rejects mixed cookie-plus-Bearer credentials and derives one
  canonical principal before authorization

### Context Derivation
```typescript
// Server-side context extraction
interface RequestContext {
  userId: string;        // From the validated BFF session or Bearer identity
  tenantId: string;      // Derived and revalidated server-side
  schoolId?: string;     // Derived from user profile/organization
  roles: string[];       // From user_roles table
}
```

### Multi-Tenant Isolation
- **Tenant Enforcement**: All queries filtered by `tenant_id` server-side
- **Client Trust**: Client NEVER sends tenant_id - derived server-side
- **RLS Policies**: Database-level tenant isolation as backup

---

## Standard Response Format

### Success Response
```typescript
interface SuccessResponse<T> {
  success: true;
  data: T;
  meta?: {
    pagination?: PaginationMeta;
    total?: number;
    filters?: Record<string, any>;
  };
  timestamp: string;
}
```

### Error Response
```typescript
interface ErrorResponse {
  success: false;
  error: {
    code: string;           // 'VALIDATION_ERROR', 'NOT_FOUND', 'UNAUTHORIZED'
    message: string;        // Human-readable message
    details?: any;          // Additional error context
    field?: string;         // For validation errors
  };
  timestamp: string;
  requestId: string;       // For debugging/tracing
}
```

### Standard HTTP Status Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (invalid/missing token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `409` - Conflict (duplicate resources)
- `422` - Unprocessable Entity (business logic violations)
- `500` - Internal Server Error

---

## Pagination & Filtering

### Pagination Parameters
```typescript
interface PaginationParams {
  page?: number;          // Default: 1
  limit?: number;         // Default: 20, Max: 100
  offset?: number;        // Alternative to page
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}
```

### Standard Query Parameters
```
GET /api/v1/students?page=1&limit=20&search=john&status=active&class_id=123&sort=admission_number&order=asc
```

### Filtering Conventions
- **Search**: `?search=term` (full-text search across relevant fields)
- **Exact Match**: `?field=value`
- **Date Ranges**: `?created_after=2024-01-01&created_before=2024-12-31`
- **Arrays**: `?status=active,enrolled` (comma-separated)
- **Sorting**: `?sort=field&order=asc|desc`

---

## Idempotency & Concurrency

### Idempotency Keys
```typescript
// For write operations that may be retried
headers: {
  'Idempotency-Key': 'uuid-v4-string'
}
```

### Optimistic Concurrency
```typescript
// For updates, include version/timestamp
{
  "id": "student-id",
  "version": "1642694400000",  // timestamp or version number
  "data": { ... }
}
```

---

## Students API Specification

### Current Backend Coverage Analysis

**StudentsController Endpoints:**

1. **POST /students** ✅
   - **Purpose**: Create new student
   - **Auth**: ADMIN, TEACHER roles
   - **Body**: CreateStudentDto
   - **Response**: Created student object
   - **Status**: IMPLEMENTED

2. **GET /students** ✅
   - **Purpose**: List all students
   - **Auth**: ADMIN, TEACHER roles
   - **Query**: None (basic implementation)
   - **Response**: Array of students with relations
   - **Status**: IMPLEMENTED
   - **GAPS**: No pagination, search, filtering

3. **GET /students/:id** ✅
   - **Purpose**: Get single student
   - **Auth**: ADMIN, TEACHER roles
   - **Response**: Student with full relations
   - **Status**: IMPLEMENTED

4. **PATCH /students/:id** ✅
   - **Purpose**: Update student
   - **Auth**: ADMIN, TEACHER roles
   - **Body**: Partial student update
   - **Status**: IMPLEMENTED

5. **DELETE /students/:id** ✅
   - **Purpose**: Delete student
   - **Auth**: ADMIN role only
   - **Status**: IMPLEMENTED

### Missing Operations (Required by Frontend)

❌ **GET /students/search** - Advanced search with filters  
❌ **GET /students/stats** - Student statistics (counts by status)  
❌ **PATCH /students/:id/status** - Update student status only  
❌ **GET /students/export** - Export student data  
❌ **POST /students/bulk** - Bulk operations  

### Frontend Hook Analysis: useStudents.ts

**Operations Currently Done via Direct DB Calls:**

> **SUPERSEDED (preflight G1.5, 2026-12-18):** the direct client `supabase.from("students")`
> queries below are retired evidence, not an implementation option. Clients reach
> business data only through NestJS (`@brightpath/shared/api` via the `/api` BFF, ADR-005;
> INV-CONTRACT-012).

1. **Student List with Search** (Line 76-95)
   ```typescript
   // CURRENT: Direct supabase query
   let query = supabase.from("students").select(...)
     .eq("tenant_id", profile.tenant_id)
     .is("deleted_at", null);
   if (searchQuery) {
     query = query.or(`first_name.ilike.%${searchQuery}%,...`);
   }
   ```
   **NEEDS**: Enhanced backend endpoint with search/filter support

> **SUPERSEDED (preflight G1.5, 2026-12-18):** as above; do not copy these client queries.

2. **Single Student with Relations** (Line 117-133)
   ```typescript
   // CURRENT: Direct query with complex relations
   supabase.from("students").select(`
     *, student_enrollments(id, status, class_sections(id, name))
   `)
   ```
   **NEEDS**: Backend endpoint to include relations

3. **Student Statistics** (Line 458-495)
   ```typescript
   // CURRENT: Multiple count queries
   supabase.from("students").select("id", { count: "exact" })
     .eq("tenant_id", profile.tenant_id)
     .eq("current_status", "active")
   ```
   **NEEDS**: Dedicated stats endpoint

---

## Next Steps

1. **Enhance StudentsController** to support all frontend operations
2. **Add missing endpoints** for search, stats, bulk operations  
3. **Implement pagination** and filtering
4. **Migrate useStudents.ts** to use backend APIs
5. **Update other modules** following same pattern

---

## Edge Function API Contracts

### Supabase Edge Function source inventory (contained, not released)

The names below describe legacy/target source capabilities, not currently
available production operations. With no approved profile, every hosted Edge
entrypoint is required to return `503` at the shared outer serve boundary before
CORS, auth, body, database or provider work. The source repair remains
`FIXED_NOT_LIVE` until the deployment receipts in `docs/OWNER_ACTIONS.md` exist.
This list is descriptive and non-exhaustive; it is not an operation catalogue or
release allowlist.

**Payment Processing:**
- `initiate-mpesa-payment` - M-Pesa STK Push payment initiation
- `initiate-airtel-payment` - Airtel Money payment processing  
- `initiate-mtn-payment` - MTN Mobile Money payment processing
- `mpesa-webhook` - M-Pesa payment confirmation webhook
- `stripe-webhook` - Stripe payment webhook processing

**Communication & Notifications:**
- `send-sms` - SMS message delivery via Africa's Talking
- `send-email` - Email delivery via SendGrid/SES
- `send-whatsapp` - WhatsApp message delivery
- `process-notifications` - Notification creation and delivery
- `process-fee-reminders` - Automated fee reminder processing

**User Management:**
- `create-invitation` - User invitation creation
- `accept-invitation` - Invitation acceptance processing
- `bulk-create-users` - Bulk user creation
- `cleanup-test-users` - Test user cleanup utility

**Data Operations:**
- `bulk-import-validate` - CSV data validation
- `bulk-import-execute` - Bulk data import processing
- `gdpr-export-data` - GDPR data export generation
- `gdpr-delete-data` - GDPR data deletion processing

**PDF Generation:**
- `generate-pdf-report` - Report PDF generation
- `generate-receipt-pdf` - Payment receipt PDF generation
- `generate-report-card` - Student report card generation
- `generate-student-report` - Student academic report generation

**Authentication:**
- `send-email-otp` - Email OTP delivery
- `verify-email-otp` - Email OTP verification
- `webauthn-register` - WebAuthn registration
- `webauthn-authenticate` - WebAuthn authentication

### API Response Format Standardization

**Success Response (All APIs):**
```typescript
{
  success: true,
  data: any,
  message?: string,
  meta?: PaginationMeta
}
```

**Error Response (All APIs):**
```typescript
{
  success: false,  
  error: {
    code: string,
    message: string,
    details?: any
  }
}
```

### Authentication Pattern

- **Portal/PWA:** same-origin opaque BFF cookie; unsafe methods also require the
  session-bound CSRF header. A browser Bearer token is not an approved target.
- **Flutter/authorized non-browser:** `Authorization: Bearer <jwt_token>` from
  platform-backed secure storage.
- **All JSON requests:** `Content-Type: application/json` where a body exists.
- **Ambiguity:** cookie-plus-Bearer requests are rejected.

**Tenant Context:**
- Derived and revalidated from the canonical server principal, regardless of
  which approved credential form established it
- Server-side enforcement of tenant isolation
- No client-side tenant_id required

---

## API Versioning Strategy ✅ IMPLEMENTED

**Current Version:** v1  
**Base URLs:**
- NestJS Backend: `http://localhost:3000/api/v1`
- Supabase Edge Functions are server-side provider integrations, not a client
  business API base URL

**Version Support:** 
- Backward compatibility maintained for 12 months
- Breaking changes only in major versions
- Deprecation notices 6 months in advance

---

## Complete API Catalog

### NestJS Backend APIs ✅

| Controller | Endpoints | Features | Status |
|------------|-----------|----------|---------|
| **Students** | GET/POST/PATCH/DELETE `/students` | Pagination, search, stats | ✅ Enhanced |
| **Activities** | GET/POST/PATCH/DELETE `/activities` | House points, sessions | ✅ Complete |
| **Communication** | GET/POST `/communication/*` | Messages, approvals | ✅ Working |
| **Calendar** | GET/POST/PUT/DELETE `/calendar/*` | Events, attendees | ✅ Working |
| **Analytics** | GET `/analytics/*` | Dashboard stats, reports | ✅ Working |
| **Staff** | GET/POST/PATCH/DELETE `/staff` | HR management | ✅ Working |
| **Classes** | GET/POST/PATCH/DELETE `/classes` | Class management | ✅ Working |
| **Grades** | GET/POST/PATCH `/grades` | Grade management | ✅ Working |
| **Attendance** | GET/POST `/attendance` | Attendance tracking | ✅ Working |
| **Finance** | GET/POST `/finance/*` | Payments, invoices | ✅ Working |

### Legacy Edge source families — contained, not released

| Category | Functions | Purpose | Status |
|----------|-----------|---------|--------|
| **Payments** | legacy source set | Mobile money processing | no approved profile / hosted `503` |
| **Communication** | legacy source set | SMS, Email, WhatsApp delivery | no approved profile / hosted `503` |
| **Bulk Operations** | legacy source set | Import/export, user management | no approved profile / hosted `503` |
| **PDF Generation** | legacy source set | Reports, receipts, certificates | no approved profile / hosted `503` |
| **Authentication** | legacy source set | OTP, WebAuthn | no approved profile / hosted `503` |
| **Data Management** | legacy source set | GDPR, analytics, cleanup | no approved profile / hosted `503` |

These categories are not an exhaustive catalogue, completeness claim or
release allowlist. Their checked-in containment is `FIXED_NOT_LIVE`; see
`docs/OWNER_ACTIONS.md` for deployment truth.

**Release-state correction:** 2026-09-04
