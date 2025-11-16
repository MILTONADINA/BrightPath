# System Map: BrightPath / SchoolHub Africa

**Last Updated:** 2025-01-15
**Status:** Production Ready

## Overview

This document provides a comprehensive map of the BrightPath/SchoolHub Africa system architecture, components, and data flows.

## Technology Stack

**Frontend:**
- React 18.3.1 + TypeScript 5.9.3
- Vite 7.2.2
- Tailwind CSS 3.4.17 + shadcn/ui
- React Router v6.30.1
- React Query 5.90.7
- React Hook Form 7.61.1 + Zod 3.25.76

**Backend:**
- Supabase (PostgreSQL, Auth, Realtime, Storage)
- Deno Edge Functions (58 functions)
- Row-Level Security (RLS) for multi-tenant isolation

**Infrastructure:**
- Docker + nginx (self-hosted option)
- Vercel (primary deployment)
- GitHub Actions (CI/CD)

**Monitoring:**
- Sentry (error tracking)
- Web Vitals (performance monitoring)
- Production logger (structured logging)

## Core Architecture

### Multi-Tenancy
- Organization → Tenant → School hierarchy
- Complete tenant isolation with RLS policies
- Platform admin capabilities

### Access Control
- 11 user roles with granular permissions
- Plan-based entitlements and quotas
- Feature gating and visibility controls

### Offline Support
- Service worker for asset caching
- IndexedDB for local data storage
- Offline sync queue with conflict resolution

### Payment Integration
- M-Pesa STK Push
- Airtel Money
- MTN Mobile Money
- Stripe
- Webhook handling with idempotency

### Communication
- SMS via Africa's Talking
- WhatsApp Business API
- Email (SMTP)
- Per-recipient delivery tracking

## Database

- 146 tables
- 361 RLS policies
- 124 migration files
- Complete audit logging

For detailed database schema, see [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md).

## Project Structure

```
src/
├── components/     # React components (499 files)
├── pages/          # Page components (175 files)
├── hooks/          # Custom hooks (134 files)
├── lib/            # Utilities & services (126 files)
├── contexts/       # React contexts
├── routes/         # Route configuration
└── types/          # TypeScript types

supabase/
├── functions/      # Edge functions (58 functions)
└── migrations/     # Database migrations (130+ files)

docs/               # Documentation
```

## Key Features

- Multi-tenant architecture with complete isolation
- Role-based and plan-based access control
- Offline-first operations with sync
- Local payment integrations
- Comprehensive communication channels
- Mobile-first responsive design
- PWA with install prompt
- Full audit logging

For more details, see [ARCHITECTURE.md](ARCHITECTURE.md) and [PROJECT_STATUS.md](PROJECT_STATUS.md).

