# API Overview

## API Architecture

BrightPath uses Supabase as the primary API layer:

| Type | Use Case |
|------|----------|
| Supabase REST | Standard CRUD operations |
| Supabase Realtime | Live data subscriptions |
| Edge Functions | Payment processing, 2FA, external APIs |

---

## Authentication

All API requests require authentication via JWT:

```typescript
// Supabase client automatically handles auth
const { data } = await supabase
  .from('students')
  .select('*');

// Headers sent automatically:
// Authorization: Bearer <JWT>
// apikey: <ANON_KEY>
```

---

## Request Format

### Query Parameters

```typescript
// Filtering
.eq('status', 'active')
.gte('created_at', '2024-01-01')

// Pagination
.range(0, 9)  // First 10 items
.limit(50)

// Ordering
.order('created_at', { ascending: false })

// Relations
.select('*, classes(*)')
```

---

## Response Format

### Success

```json
{
  "data": [...],
  "error": null
}
```

### Error

```json
{
  "data": null,
  "error": {
    "code": "PGRST116",
    "message": "No rows found",
    "details": null
  }
}
```

---

## Common Error Codes

| Code | HTTP | Meaning |
|------|------|---------|
| `PGRST116` | 406 | No rows found |
| `42501` | 403 | RLS policy violation |
| `23505` | 409 | Unique constraint violation |
| `23503` | 409 | Foreign key violation |

---

## Rate Limiting

| Endpoint | Limit |
|----------|-------|
| Authentication | 5 req / 15 min per IP |
| Standard queries | 100 req / min per user |
| Edge Functions | 50 req / min per user |

---

## Edge Functions

See [WEBHOOKS.md](WEBHOOKS.md) for payment endpoints.

| Function | Method | Purpose |
|----------|--------|---------|
| `initiate-mpesa-payment` | POST | Start M-Pesa STK push |
| `stripe-webhook` | POST | Handle Stripe events |
| `verify-totp` | POST | Verify 2FA code |
