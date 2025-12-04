# Backend Architecture

## Supabase Platform

BrightPath uses **Supabase** as its Backend-as-a-Service (BaaS), providing:

- **PostgreSQL 15** - Relational database
- **PostgREST** - Auto-generated RESTful API
- **Edge Functions** - Serverless functions (Deno runtime)
- **Realtime** - WebSocket subscriptions
- **Auth** - JWT-based authentication
- **Storage** - File storage service

## Database Architecture

- **146 tables** organized by functional modules
- **361 RLS policies** for data isolation and security
- **Row-Level Security (RLS)** - Enforced at database level
- **Indexes** - Optimized for common queries
- **Migrations** - Version-controlled schema changes

## API Architecture

### PostgREST API
- Auto-generated from database schema
- Type-safe queries via Supabase client
- Automatic tenant filtering via RLS
- RESTful endpoints: `GET /rest/v1/{table}`

### Edge Functions
- **89 Edge Functions** for serverless operations
- Deno runtime
- JWT verification for authenticated endpoints
- Webhook signature verification for public endpoints

## Security Architecture

### Authentication
- JWT tokens issued by Supabase Auth
- Token refresh mechanism
- Session management

### Authorization
- **Row-Level Security (RLS)** - Database-level
- **Role-Based Access Control (RBAC)** - Application-level
- **Capability-Based Permissions** - Feature-level

### Data Isolation
- Every table has `tenant_id` column
- RLS policies enforce tenant isolation
- All queries automatically filtered by tenant

For detailed security model, see [SECURITY-MODEL.md](SECURITY-MODEL.md).

## Edge Functions

### Payment Webhooks
- `mpesa-callback` - M-Pesa webhook handler
- `stripe-webhook` - Stripe webhook handler
- `airtel-callback` - Airtel Money webhook handler
- `mtn-callback` - MTN MoMo webhook handler

### User Management
- `create-invitation` - Create user invitation
- `accept-invitation` - Accept invitation
- `handle-principal-transfer` - Transfer principal

### Bulk Operations
- `bulk-import-validate` - Validate bulk import
- `bulk-import-execute` - Execute bulk import

For API reference, see [API.md](../API.md).

