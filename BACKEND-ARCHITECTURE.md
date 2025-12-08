# Backend Architecture

## Technology Stack

| Technology     | Purpose              |
| -------------- | -------------------- |
| Supabase       | Backend-as-a-Service |
| PostgreSQL     | Database             |
| GoTrue         | Authentication       |
| PostgREST      | REST API             |
| Edge Functions | Serverless Compute   |

## Supabase Services

### Authentication (GoTrue)

- Email/password authentication
- Social OAuth providers
- Multi-factor authentication (MFA)
- Session management
- Password reset flows

### Database (PostgreSQL)

- Primary data store
- Row-Level Security (RLS)
- Stored procedures/functions
- Triggers for automation
- Full-text search

### Realtime

- WebSocket subscriptions
- Row-level changes
- Broadcast channels
- Presence tracking

### Storage

- File uploads
- Image transformations
- Access control policies
- CDN delivery

### Edge Functions

- Payment processing (M-Pesa, Stripe)
- Email/SMS notifications
- Scheduled tasks
- Webhook handlers

## API Design

### RESTful Endpoints

All data access via PostgREST:

```
GET    /rest/v1/students          # List students
POST   /rest/v1/students          # Create student
PATCH  /rest/v1/students?id=eq.X  # Update student
DELETE /rest/v1/students?id=eq.X  # Delete student
```

### RPC Functions

Custom database functions:

```
POST /rest/v1/rpc/get_dashboard_stats
POST /rest/v1/rpc/record_payment_atomic
POST /rest/v1/rpc/transfer_student
```

## Security Model

1. **Authentication** - JWT tokens via Supabase Auth
2. **Authorization** - RLS policies per table
3. **Multi-tenancy** - tenant_id filtering
4. **Rate Limiting** - Per-user request limits
5. **Input Validation** - Server-side validation

## Error Handling

- Consistent error response format
- PostgreSQL error codes mapped to HTTP
- Graceful degradation for edge cases
- Detailed logging for debugging
