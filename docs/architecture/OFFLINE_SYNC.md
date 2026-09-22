# Offline-First Architecture

> Last Updated: 2026-03-20
> Status: Active
> See also: [NATIVE_APP_ARCHITECTURE.md](NATIVE_APP_ARCHITECTURE.md) for Flutter-specific offline implementation

## Overview

BrightPath supports offline usage for areas with unreliable connectivity, common in many African regions. The offline strategy differs by surface:

| Surface | Offline Requirement | Technology | Storage |
|---------|-------------------|-----------|---------|
| Marketing Website | Not needed | N/A | N/A |
| Web Admin Portal | Optional | Service Worker | IndexedDB |
| **Native Apps (Flutter)** | **Mandatory** | **Drift (SQLite) + SyncService** | **SQLite** |
| PWA Fallback | Supported | Service Worker | IndexedDB |

**Native apps are the primary offline experience.** The Flutter app must handle attendance marking, grade viewing, messaging, and timetable access entirely offline. PWA offline is supplemental.

---

## Offline Capabilities

### What Works Offline (Native App + PWA)

| Feature | Offline Support | Surface |
|---------|----------------|---------|
| View dashboard | Cached data | Native + PWA |
| View student list | Cached data | Native + PWA |
| View class roster | Cached data | Native + PWA |
| Mark attendance | Queue + Sync | Native + PWA |
| Enter grades | Queue + Sync | Native + PWA |
| View timetable | Cached data | Native + PWA |
| View messages | Cached data | Native |
| View own profile | Cached data | Native + PWA |

### What Requires Online

| Feature | Reason |
|---------|--------|
| Make payments | Real-time verification (M-Pesa STK Push) |
| Initial authentication | Security requirement |
| Real-time messaging (send) | Server-mediated delivery |
| Report generation | Server-side computation |
| Admin configuration | Low-frequency, data-intensive |

---

## Sync Protocol (Shared Across Web and Native)

Both web and native follow the same sync protocol. The implementation differs (IndexedDB vs SQLite) but the logic is identical:

```
┌──────────────────────────────────────────────────┐
│              User Action (Offline)                │
│    e.g., Mark student present                    │
└─────────────────┬────────────────────────────────┘
                  │
                  ▼
┌──────────────────────────────────────────────────┐
│           Network Check                           │
│   Native: connectivity_plus                      │
│   Web: navigator.onLine + health check           │
└─────────────────┬────────────────────────────────┘
                  │
        ┌─────────┴─────────┐
        ▼                   ▼
   ┌─────────┐        ┌──────────┐
   │ ONLINE  │        │ OFFLINE  │
   └────┬────┘        └────┬─────┘
        │                   │
        ▼                   ▼
   ┌─────────────┐  ┌──────────────────┐
   │ Send to     │  │ Store in local   │
   │ NestJS API  │  │ DB + sync queue  │
   └─────────────┘  └──────┬───────────┘
                           │
                           ▼ (when online)
                    ┌──────────────────┐
                    │ Process queue:   │
                    │ 1. Check conflict│
                    │ 2. Resolve       │
                    │ 3. Send to API   │
                    │ 4. Remove item   │
                    └──────────────────┘
```

### Queue Operation Schema

```
{
  id: UUID,
  type: "create" | "update" | "delete",
  table: string,           // Entity type (attendance, grades, etc.)
  data: JSON,              // Full record
  timestamp: milliseconds, // When queued
  retries: number,         // Retry count (max 5)
  status: "pending" | "syncing" | "failed" | "conflicted",
  conflictStrategy: "versioned-cas" | "server-authoritative" | "append-only" | "manual",
  tenantId: string         // Multi-tenant isolation
}
```

### Retry Strategy

| Attempt | Delay | Cumulative |
|---------|-------|-----------|
| 1 | Immediate | 0s |
| 2 | 2 seconds | 2s |
| 3 | 4 seconds | 6s |
| 4 | 8 seconds | 14s |
| 5 | 16 seconds | 30s |
| After 5 | Mark as failed | User can retry manually |

---

## Conflict Resolution

### Strategy: Versioned Commands, Never Blind Last-Write-Wins

Queued changes carry a server-issued aggregate version or create identity. The
backend consumes an accepted version with compare-and-set in the same
transaction as the authoritative writes. Client clocks and queue timestamps
order local work only; they never authorize an overwrite.

### Resolution Strategies

| Strategy | When to Use | Behavior |
|----------|------------|----------|
| **versioned-cas** | Attendance and other replace-style aggregates | Accept only the exact observed base; quarantine both snapshots on conflict |
| **server-authoritative** | Grade publication and financial data | Reject stale commands and retain the user's intent for visible, authorized resolution |
| **append-only** | Messages and immutable events | A stable client UUID and idempotency key make replay deduplicated |
| **manual** | Concurrent edits by different users | Show UI dialog; user chooses |

### Manual Resolution (Implemented)

For critical data, both web and native show a conflict resolution UI:
- Display local version vs server version side-by-side
- User chooses: keep mine, use server, or merge
- Resolution logged for audit

---

## Offline Packs

Schools can download data packs for guaranteed offline access:

| Pack | Contents | Approximate Size |
|------|----------|-----------------|
| Student List | All students + photos | ~50MB |
| Academic Year | Classes, subjects, assessments | ~10MB |
| Attendance History | Past 30 days | ~5MB |

---

## Implementation by Surface

### Native App (Flutter) — Primary Offline Surface

| Component | Technology |
|-----------|-----------|
| Local database | Drift (type-safe SQLite ORM) |
| Network detection | `connectivity_plus` package |
| Background sync | `workmanager` plus foreground reconnect triggers; operating-system scheduling is opportunistic and no fixed 30-second guarantee is claimed |
| Token storage | `flutter_secure_storage` (Keychain/Keystore) |
| State management | Riverpod (offline-aware providers) |

Files: See `apps/flutter/lib/core/offline/` and [NATIVE_APP_ARCHITECTURE.md](NATIVE_APP_ARCHITECTURE.md)

### Web PWA — Fallback Offline Surface

| Component | Technology |
|-----------|-----------|
| Local database | IndexedDB |
| Network detection | `navigator.onLine` + health check endpoint |
| Background sync | Service Worker sync events |
| Session storage | Opaque ADR-005 BFF handle in a host-only HttpOnly cookie; no credential in IndexedDB, Cache API, service-worker state, or Web Storage |
| State management | React hooks (`useOfflineSync`, `useOfflineQuery`) |

Files:
- `apps/portal/src/lib/offline/` — Offline utilities
- `apps/portal/src/hooks/useOfflineSync.ts` — Sync hook
- `apps/portal/public/sw.js` — Service worker
