# Architecture Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (React)                         │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────────────────┐ │
│  │ Pages   │  │Components│ │ Hooks   │  │ Contexts (Auth,etc) │ │
│  └────┬────┘  └────┬────┘  └────┬────┘  └──────────┬──────────┘ │
└───────┼────────────┼───────────┼───────────────────┼────────────┘
        │            │           │                   │
        └────────────┴───────────┴───────────────────┘
                              │
                    ┌─────────▼─────────┐
                    │   Supabase Client │
                    └─────────┬─────────┘
                              │
┌─────────────────────────────┼─────────────────────────────────────┐
│                     Supabase Platform                             │
│  ┌─────────────┐  ┌─────────▼─────────┐  ┌──────────────────────┐│
│  │ Edge        │  │   PostgreSQL       │  │   Supabase Auth      ││
│  │ Functions   │  │   + RLS Policies   │  │   (JWT, 2FA)         ││
│  │ (Deno)      │  │                    │  │                      ││
│  └──────┬──────┘  └────────────────────┘  └──────────────────────┘│
└─────────┼─────────────────────────────────────────────────────────┘
          │
    ┌─────▼─────┐
    │ External  │
    │ Services  │
    │ M-Pesa    │
    │ Stripe    │
    │ SMS       │
    └───────────┘
```

---

## Key Architectural Decisions

| Decision | Rationale |
|----------|-----------|
| Supabase over custom backend | Faster development, built-in RLS, managed infrastructure |
| Row-Level Security | Database-enforced tenant isolation (security) |
| Edge Functions | Serverless, secure API keys, payment processing |
| React + Vite | Fast builds, modern DX, TypeScript support |
| PWA | Offline support for African connectivity |

---

## Layer Responsibilities

### Frontend (React)
- UI rendering and state management
- Client-side routing
- Form handling and validation
- Offline-first storage (IndexedDB)

### Supabase Client
- Authentication token management
- Real-time subscriptions
- Database queries (RLS-filtered)

### PostgreSQL + RLS
- Data storage
- Tenant isolation enforcement
- Business rule constraints
- Referential integrity

### Edge Functions
- Payment processing (secrets handling)
- 2FA verification
- Webhook processing
- External API integrations

---

## Data Flow

```
User Action → React Component → Supabase Client → PostgreSQL (RLS check)
     │                                                    │
     │              ← Response (filtered by tenant) ←─────┘
     │
     └─→ Edge Function (if payment/external API) → External Service
```

---

## Related Documentation

- [Multi-Tenancy](MULTI_TENANCY.md)
- [RBAC](RBAC.md)
- [Integrations](INTEGRATIONS.md)
- [Offline Sync](OFFLINE_SYNC.md)
