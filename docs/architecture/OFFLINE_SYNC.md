# Offline-First Architecture

## Overview

BrightPath supports offline usage for areas with unreliable connectivity, common in many African regions.

---

## PWA Features

| Feature | Status |
|---------|--------|
| Service Worker | ✅ Implemented |
| App Install Prompt | ✅ Implemented |
| Offline Indicator | ✅ Implemented |
| Background Sync | ✅ Implemented |
| Push Notifications | 🚧 Roadmap |

---

## Offline Capabilities

### What Works Offline

| Feature | Offline Support |
|---------|----------------|
| View dashboard | ✅ Cached |
| View student list | ✅ Cached |
| View class roster | ✅ Cached |
| Mark attendance | ✅ Queue + Sync |
| Enter grades | ✅ Queue + Sync |
| View own profile | ✅ Cached |

### What Requires Online

| Feature | Reason |
|---------|--------|
| Make payments | Real-time verification |
| User authentication | Security requirement |
| Real-time messaging | WebSocket needed |

---

## Sync Queue Architecture

```
┌─────────────────────────────────────────────┐
│              User Action                     │
│    (e.g., Mark student present)             │
└─────────────────┬───────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────┐
│           Online Check                       │
│   navigator.onLine && fetch check           │
└─────────────────┬───────────────────────────┘
                  │
        ┌─────────┴─────────┐
        │                   │
        ▼                   ▼
   ┌─────────┐        ┌─────────┐
   │ ONLINE  │        │ OFFLINE │
   └────┬────┘        └────┬────┘
        │                   │
        ▼                   ▼
   ┌─────────┐     ┌──────────────┐
   │ Send to │     │ Store in     │
   │ Supabase│     │ IndexedDB    │
   └─────────┘     │ Sync Queue   │
                   └──────┬───────┘
                          │
                          ▼ (when online)
                   ┌──────────────┐
                   │ Process      │
                   │ Queue Items  │
                   └──────────────┘
```

---

## Conflict Resolution

### Strategy: Last-Write-Wins with Timestamps

```typescript
// Each offline mutation includes timestamp
const mutation = {
  table: 'attendance_entries',
  operation: 'upsert',
  data: { student_id, status: 'present' },
  timestamp: Date.now(),
  clientId: getClientId()
};
```

### Manual Conflict Resolution (Future)

For critical data, show conflict UI:
- Display both versions
- Let user choose
- Log resolution

---

## Offline Packs

Schools can download packs for guaranteed offline access:

| Pack | Contents | Size |
|------|----------|------|
| Student List | All students + photos | ~50MB |
| Academic Year | Classes, subjects, assessments | ~10MB |
| Attendance | Past 30 days | ~5MB |

---

## Implementation Files

- `src/lib/offline/` - Offline utilities
- `src/hooks/useOfflineSync.ts` - Sync hook
- `public/sw.js` - Service worker
- `vite.config.ts` - Workbox config
