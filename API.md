# API Reference

Complete API reference for BrightPath / SchoolHub Africa.

## Base URL

- **Development:** `http://localhost:54321` (local Supabase)
- **Production:** `https://your-project.supabase.co`

## Authentication

All API requests (except public endpoints) require a JWT token:

```typescript
Authorization: Bearer <jwt-token>
```

The token is automatically included in Supabase client requests.

## Database API (PostgREST)

BrightPath uses Supabase's PostgREST API, which automatically generates REST endpoints from database tables.

### Base Endpoint

```
/rest/v1/{table_name}
```

### Query Parameters

- `select` - Specify columns to return
- `filter` - Filter rows (e.g., `id=eq.123`)
- `order` - Order results (e.g., `order=created_at.desc`)
- `limit` - Limit number of results
- `offset` - Skip results for pagination

### Examples

```typescript
// Get all students (filtered by tenant via RLS)
GET /rest/v1/students?select=*

// Get student by ID
GET /rest/v1/students?id=eq.{id}&select=*

// Create student
POST /rest/v1/students
Body: { name, email, tenant_id, ... }

// Update student
PATCH /rest/v1/students?id=eq.{id}
Body: { name, ... }

// Delete student
DELETE /rest/v1/students?id=eq.{id}
```

## Core Resources

### Students

```typescript
// Get all students
GET /rest/v1/students?select=*

// Get student with relations
GET /rest/v1/students?select=*,enrollments(*),parents(*)

// Create student
POST /rest/v1/students
Body: {
  name: string;
  email: string;
  tenant_id: string;
  date_of_birth?: string;
  // ... other fields
}

// Update student
PATCH /rest/v1/students?id=eq.{id}
Body: { name?: string; ... }

// Delete student
DELETE /rest/v1/students?id=eq.{id}
```

### Staff

```typescript
// Get all staff
GET /rest/v1/staff?select=*

// Get staff by role
GET /rest/v1/staff?role=eq.teacher&select=*

// Create staff
POST /rest/v1/staff
Body: {
  name: string;
  email: string;
  role: string;
  tenant_id: string;
  // ... other fields
}
```

### Invoices

```typescript
// Get invoices
GET /rest/v1/invoices?select=*

// Get invoice with items
GET /rest/v1/invoices?select=*,items(*)

// Create invoice
POST /rest/v1/invoices
Body: {
  student_id: string;
  tenant_id: string;
  due_date: string;
  items: InvoiceItem[];
  // ... other fields
}
```

### Payments

```typescript
// Get payments
GET /rest/v1/payments?select=*

// Get payment by invoice
GET /rest/v1/payments?invoice_id=eq.{invoice_id}

// Create payment
POST /rest/v1/payments
Body: {
  invoice_id: string;
  amount: number;
  method: string;
  tenant_id: string;
  // ... other fields
}
```

### Attendance

```typescript
// Get attendance records
GET /rest/v1/attendance?select=*

// Get attendance by date
GET /rest/v1/attendance?date=eq.{date}&select=*

// Mark attendance
POST /rest/v1/attendance
Body: {
  student_id: string;
  date: string;
  status: 'present' | 'absent' | 'late';
  tenant_id: string;
}
```

### Grades

```typescript
// Get grades
GET /rest/v1/grades?select=*

// Get grades by assessment
GET /rest/v1/grades?assessment_id=eq.{assessment_id}

// Create/update grade
POST /rest/v1/grades
Body: {
  student_id: string;
  assessment_id: string;
  score: number;
  tenant_id: string;
}
```

## Edge Functions

Edge Functions are serverless functions deployed to Supabase.

### Payment Processing

```typescript
// Process payment
POST /functions/v1/process-payment
Body: {
  invoice_id: string;
  method: 'mpesa' | 'airtel' | 'mtn' | 'stripe';
  amount: number;
  // method-specific fields
}
```

### Communication

```typescript
// Send SMS
POST /functions/v1/send-sms
Body: {
  to: string;
  message: string;
  tenant_id: string;
}

// Send Email
POST /functions/v1/send-email
Body: {
  to: string;
  subject: string;
  body: string;
  tenant_id: string;
}
```

## Realtime Subscriptions

Subscribe to database changes:

```typescript
// Subscribe to student changes
supabase
  .channel('students')
  .on('postgres_changes', {
    event: '*',
    schema: 'public',
    table: 'students',
    filter: `tenant_id=eq.${tenantId}`
  }, (payload) => {
    console.log('Change received!', payload);
  })
  .subscribe();
```

## Row-Level Security (RLS)

All API requests are automatically filtered by RLS policies:

- **Tenant Isolation** - Users can only access their tenant's data
- **Role-Based Access** - Permissions based on user role
- **Automatic Filtering** - No need to manually add `tenant_id` filters

## Error Handling

### Standard Error Response

```typescript
{
  message: string;
  code?: string;
  details?: any;
}
```

### Common Error Codes

- `PGRST116` - Not found
- `PGRST301` - Unauthorized
- `23505` - Unique constraint violation
- `23503` - Foreign key violation

## Rate Limiting

- **API Requests:** 1000 requests/minute (default)
- **Authentication:** 10 requests/minute
- **Storage:** 100 requests/minute

## TypeScript Types

All API types are auto-generated from database schema:

```typescript
import type { Database } from '@/integrations/supabase/types';

type Student = Database['public']['Tables']['students']['Row'];
type Invoice = Database['public']['Tables']['invoices']['Row'];
```

## Client Usage

### Using Supabase Client

```typescript
import { supabase } from '@/integrations/supabase/client';

// Get students
const { data, error } = await supabase
  .from('students')
  .select('*');

// Create student
const { data, error } = await supabase
  .from('students')
  .insert({ name, email, tenant_id });

// Update student
const { data, error } = await supabase
  .from('students')
  .update({ name })
  .eq('id', studentId);
```

### Using React Query

```typescript
import { useQuery, useMutation } from '@tanstack/react-query';
import { useStudents } from '@/hooks/useStudents';

// Get students
const { data, isLoading, error } = useStudents();

// Create student
const { mutate } = useCreateStudent();
mutate({ name, email, tenant_id });
```

## Additional Resources

- [Supabase PostgREST API](https://supabase.com/docs/reference/javascript/introduction)
- [PostgREST Documentation](https://postgrest.org/)
- [Database Schema](docs/technical/DATABASE-SCHEMA.md)

---

**Last Updated:** 2025-01-XX

