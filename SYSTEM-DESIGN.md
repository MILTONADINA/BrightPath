# System Design

## Overview

BrightPath/SchoolHub Africa is a comprehensive, multi-tenant school management platform built for the African educational market.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Layer                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │
│  │   Browser   │  │  PWA/Mobile │  │   Admin     │              │
│  │   (React)   │  │   (iOS/And) │  │   Console   │              │
│  └─────────────┘  └─────────────┘  └─────────────┘              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        API Layer                                 │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              Supabase (Backend-as-a-Service)                ││
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    ││
│  │  │  Auth    │  │ Realtime │  │ Storage  │  │  Edge    │    ││
│  │  │ (GoTrue) │  │ (Phoenix)│  │  (S3)    │  │Functions │    ││
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘    ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       Data Layer                                 │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │              PostgreSQL with Row-Level Security             ││
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐                  ││
│  │  │ Tenants  │  │ Schools  │  │ Users    │                  ││
│  │  │ (Multi)  │  │ (Data)   │  │ (Auth)   │                  ││
│  │  └──────────┘  └──────────┘  └──────────┘                  ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

## Core Design Principles

1. **Multi-Tenancy First** - Complete data isolation via RLS policies
2. **Offline-First PWA** - Works without internet connectivity
3. **Role-Based Access** - Granular permissions per tenant/school
4. **African Market Focus** - M-Pesa, mobile-first, vernacular support

## Key Subsystems

| Subsystem      | Purpose          | Technology                 |
| -------------- | ---------------- | -------------------------- |
| Authentication | User identity    | Supabase Auth + MFA        |
| Authorization  | Access control   | RLS + RBAC                 |
| Data Storage   | Persistence      | PostgreSQL                 |
| File Storage   | Documents/Images | Supabase Storage           |
| Real-time      | Live updates     | Supabase Realtime          |
| Payments       | Fee collection   | M-Pesa + Stripe            |
| Offline        | PWA capabilities | Service Worker + IndexedDB |

## Data Flow

1. User authenticates → JWT token issued
2. Request includes tenant_id context
3. RLS policies filter data automatically
4. Mutations queued offline, synced when online
5. Real-time subscriptions for live updates

## Scalability Considerations

- Horizontal scaling via Supabase infrastructure
- Database partitioning by tenant_id
- CDN for static assets
- Edge functions for compute-intensive operations
