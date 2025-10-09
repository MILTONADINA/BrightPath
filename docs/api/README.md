# API Documentation

## Overview

This documentation covers all API endpoints and database operations available in the School Management System.

## Table of Contents

1. [Authentication](./authentication.md)
2. [Students](./students.md)
3. [Teachers](./teachers.md)
4. [Grades & Assessments](./grades.md)
5. [Finance](./finance.md)
6. [Attendance](./attendance.md)
7. [Calendar](./calendar.md)
8. [Messaging](./messaging.md)
9. [Integrations](./integrations.md)
10. [Webhooks](./webhooks.md)

## Base URL

All API requests are made through the Supabase client:

```typescript
import { supabase } from '@/integrations/supabase/client';
```

## Authentication

All API requests require authentication. Include the user's session token in requests:

```typescript
const { data: { session } } = await supabase.auth.getSession();
```

## Rate Limiting

- **Authentication**: 5 requests per minute
- **Read Operations**: 100 requests per minute
- **Write Operations**: 50 requests per minute
- **Bulk Operations**: 10 requests per minute

## Error Handling

All API responses follow this format:

```typescript
{
  data: any | null,
  error: {
    message: string,
    code: string,
    details: string
  } | null
}
```

### Common Error Codes

- `PGRST116` - Row not found
- `23505` - Unique constraint violation
- `23503` - Foreign key violation
- `42501` - Insufficient privileges
- `PGRST301` - JWT expired

## Pagination

List endpoints support pagination:

```typescript
const { data, error } = await supabase
  .from('students')
  .select('*')
  .range(0, 9) // First 10 items
  .order('created_at', { ascending: false });
```

## Filtering

Use Supabase query filters:

```typescript
const { data, error } = await supabase
  .from('students')
  .select('*')
  .eq('status', 'active')
  .ilike('full_name', '%john%')
  .gte('admission_date', '2024-01-01');
```

## Sorting

```typescript
const { data, error } = await supabase
  .from('students')
  .select('*')
  .order('full_name', { ascending: true });
```

## Relations

Fetch related data:

```typescript
const { data, error } = await supabase
  .from('students')
  .select(`
    *,
    profile:profiles(*),
    enrollments(
      *,
      class_section:class_sections(*)
    )
  `);
```

## Real-time Subscriptions

Subscribe to changes:

```typescript
const channel = supabase
  .channel('students-changes')
  .on(
    'postgres_changes',
    {
      event: '*',
      schema: 'public',
      table: 'students'
    },
    (payload) => {
      console.log('Change received!', payload);
    }
  )
  .subscribe();
```

## Bulk Operations

Use the batch operations API for bulk updates:

```typescript
const { data, error } = await supabase
  .from('batch_operations')
  .insert({
    tenant_id: 'tenant-id',
    operation_type: 'update',
    entity_type: 'students',
    parameters: { status: 'active' },
    total_records: 100
  });
```

## File Uploads

Upload files to storage:

```typescript
const { data, error } = await supabase.storage
  .from('course-materials')
  .upload(`${tenantId}/file.pdf`, file);
```

## Security

### Row Level Security (RLS)

All tables have RLS enabled. Policies ensure:
- Users can only access data in their tenant
- Role-based access control
- Data isolation between organizations

### Data Validation

All inputs are validated:
- Required fields enforced
- Type checking
- Business logic validation
- Sanitization against XSS/injection

## Best Practices

1. **Always handle errors** - Check `error` in responses
2. **Use transactions** - For related operations
3. **Implement retry logic** - For network failures
4. **Cache when possible** - Reduce database load
5. **Use proper indexes** - For performance
6. **Validate input** - Before sending to API
7. **Use TypeScript** - For type safety

## Support

For API issues:
- Check error messages
- Review RLS policies
- Verify authentication
- Check rate limits
- Review logs at `/monitoring`

## Examples

See individual API documentation files for detailed examples and use cases.
