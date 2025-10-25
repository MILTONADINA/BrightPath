# PWA & Offline Strategy Documentation

**Version:** 1.0  
**Last Updated:** 2025-10-25  
**Owner:** Engineering Team  
**Status:** Active

## Table of Contents

1. [Overview](#overview)
2. [PWA Configuration](#pwa-configuration)
3. [Caching Strategy](#caching-strategy)
4. [Data Strategy](#data-strategy)
5. [Offline Mutations](#offline-mutations)
6. [Error UX & User Experience](#error-ux--user-experience)
7. [Service Worker Behavior](#service-worker-behavior)
8. [Testing Checklist](#testing-checklist)
9. [Known Gaps & Future Work](#known-gaps--future-work)
10. [Operations Guide](#operations-guide)

---

## Overview

SchoolHub is a Progressive Web App (PWA) with offline-first capabilities designed for African schools with intermittent connectivity. The app provides graceful degradation when offline and automatic synchronization when connectivity is restored.

### Key Features

- ✅ **Service Worker**: Active caching and offline page serving
- ✅ **Offline Detection**: Real-time network status monitoring
- ✅ **Operation Queueing**: Local storage of mutations with auto-sync
- ✅ **Push Notifications**: Server-driven notifications with PWA support
- ✅ **Install Prompt**: Native-like installation on mobile devices
- ⚠️ **IndexedDB Sync**: Planned (currently using secure localStorage)
- ⚠️ **Conflict Resolution**: Basic (last-write-wins, no CRDT)

---

## PWA Configuration

### Manifest (`/public/manifest.json`)

```json
{
  "name": "SchoolHub - School Management System",
  "short_name": "SchoolHub",
  "start_url": "/",
  "display": "standalone",
  "theme_color": "#1e40af",
  "icons": [192px, 512px]
}
```

**Shortcuts:**
- Dashboard (`/dashboard`)
- Students (`/students`)
- Grades (`/grades`)

### Installation

The app uses a deferred install prompt pattern:
- **File**: `src/lib/pwaSetup.ts`
- **Trigger**: Browser fires `beforeinstallprompt` event
- **UX**: Custom banner/button (ID: `pwa-install-banner`)
- **Platform Support**: Android, iOS 16.4+, Desktop PWA

### Service Worker Registration

**Location**: `/public/sw.js`  
**Scope**: `/` (entire app)  
**Registration**: `src/lib/pwaSetup.ts` → `registerServiceWorker()`

**Kill Switch:**
- Preview/dev environments: Automatically disabled
- Manual override: `?sw=off` URL param or `localStorage.setItem('sw:disable', '1')`
- Reason: Prevents stale cache issues during active development

---

## Caching Strategy

### Static Asset Caching

| Asset Type | Strategy | Cache Name | Behavior |
|------------|----------|------------|----------|
| HTML (`/`, `/index.html`) | **Network-first, fallback to cache** | `school-ms-v3` | Precached on install |
| JavaScript/CSS bundles | **Cache-first** | `runtime-cache` | Cached after first load |
| Fonts | **Cache-first** | `runtime-cache` | Long-term cache |
| Images (icons, logos) | **Cache-first** | `runtime-cache` | Cached on demand |
| Favicon | **Cache-first** | `school-ms-v3` | Precached |

### Cache Versioning

- **Primary Cache**: `school-ms-v3` (precache)
- **Runtime Cache**: `runtime-cache` (dynamic assets)
- **Invalidation**: On service worker `activate`, old caches are deleted

### Cache Size Limits

No explicit limits set. Browser will evict caches under storage pressure (typically 50MB+ available per origin).

---

## Data Strategy

### React Query Configuration

**File**: `src/App.tsx`

```typescript
staleTime: 300000,        // 5 minutes (data considered fresh)
gcTime: 600000,           // 10 minutes (cache retention)
refetchOnWindowFocus: false,
refetchOnMount: false,
retry: 1
```

### API Request Strategy

| Request Type | Strategy | Caching | Timeout |
|--------------|----------|---------|---------|
| Supabase REST API (`/rest/*`) | **Network-only** (DO NOT CACHE) | None | 10s |
| Supabase Edge Functions (`/functions/*`) | **Network-only** (DO NOT CACHE) | None | 10s |
| Authentication requests | **Network-only** | None | 10s |
| Static assets (JS/CSS/images) | **Cache-first** | Runtime | ∞ |

**Security Note**: API responses containing auth tokens, PII, or sensitive data are NEVER cached by the service worker.

### Background Revalidation

React Query handles background revalidation:
- After `staleTime` expires, queries refetch in background
- No explicit service worker revalidation (API responses not cached)

### Offline Data Access

When offline:
1. **Cached UI**: App shell (HTML/JS/CSS) loads from cache
2. **Stale Query Data**: React Query returns last successful response (if within `gcTime`)
3. **Error Handling**: API calls fail gracefully → see Error UX section

---

## Offline Mutations

### Operation Queueing

**Implementation**: `src/hooks/useOfflineSync.ts`

When offline, mutations are queued in secure localStorage:

```typescript
interface QueuedOperation {
  id: string;                      // Unique ID
  type: "create" | "update" | "delete";
  table: string;                   // Target DB table
  data: any;                       // Payload
  timestamp: number;               // Created time
}
```

**Storage**: `secureStorage.setItem('offline_queue', operations)`

### Database Table: `offline_sync_queue`

**Migration**: `20251001091814_c902bda9-bf67-433c-9d96-5fa66baf27bc.sql`

```sql
CREATE TABLE offline_sync_queue (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  operation_type TEXT,             -- 'attendance', 'grade', 'payment'
  entity_type TEXT,
  entity_id UUID,
  payload JSONB,
  status TEXT DEFAULT 'pending',   -- pending | processing | completed | failed
  attempts INTEGER DEFAULT 0,
  max_attempts INTEGER DEFAULT 3,
  created_at TIMESTAMP,
  processed_at TIMESTAMP
);
```

**RLS Policy**: Users can only manage their own queue items.

### Synchronization Strategy

**Trigger**: Automatic when network comes back online

1. **Detection**: `window.addEventListener('online', ...)`
2. **Sync Function**: `useOfflineSync.syncQueue()`
3. **Processing**:
   - Process queued operations in FIFO order
   - Retry failed operations (max 3 attempts)
   - Remove successful operations from queue
4. **Conflict Resolution**: **Last-write-wins** (no CRDT or merge logic)

**Service Worker Sync**: Uses Background Sync API (`sync` event) for resilience if app is closed.

### Conflict Resolution (Current State)

⚠️ **Basic Implementation**: Last write wins. No sophisticated merge logic.

**Known Scenarios:**
- **Scenario A**: User edits grade offline, someone else edits same grade online → Last sync overwrites
- **Scenario B**: User creates record offline, gets assigned temp ID → Server assigns real UUID on sync
- **Scenario C**: User deletes record offline, someone else edits it online → Depends on sync order

**Future Work**: Implement operational transforms or CRDT for critical data (grades, attendance).

---

## Error UX & User Experience

### Offline Detection

**Files:**
- `src/lib/offlineMode.ts` - Core offline detection logic
- `src/hooks/useOfflineSync.ts` - React hook for components

**Triggers:**
- `navigator.onLine` check
- `fetch()` network errors (timeout, ECONNREFUSED, CORS)
- Supabase error handling wrapper

### User Notifications

| Event | Notification | Duration | Type |
|-------|--------------|----------|------|
| Goes offline | "Working offline. Changes will sync when connection is restored." | Toast | Warning (yellow) |
| Comes back online | "Connection restored. All features are now available." | Toast | Success (green) |
| Mutation queued | "Saved offline. This change will sync when you're back online." | Toast | Info (blue) |
| Sync complete | "Sync complete. All changes have been synced." | Toast | Success |
| Sync failed | "Sync failed. Some changes couldn't be synced. Will retry later." | Toast | Error (red) |

**Library**: `sonner` toast notifications

### Disabled States

When offline:
- ✅ **Read-only mode**: Forms disabled or show "Offline" badge
- ✅ **Action buttons**: Disabled with tooltip "Available when online"
- ⚠️ **Not implemented consistently**: Some features may still allow edits

**Recommendation**: Add `isOffline()` checks to mutation buttons in critical flows (payments, grade submission).

### Retry Affordances

- **Automatic Retry**: 3 attempts with exponential backoff (planned in service worker)
- **Manual Retry**: User can trigger sync via UI (if implemented)
- **Sync Status Indicator**: Show pending operations count (e.g., "3 changes pending sync")

**Implementation Gap**: No visible sync status indicator in current UI.

---

## Service Worker Behavior

### File: `/public/sw.js`

**Version**: `school-ms-v3`

### Install Phase

```javascript
self.addEventListener('install', (event) => {
  // Precache core assets: /, /index.html, /favicon.ico
  caches.open('school-ms-v3').then(cache => cache.addAll(PRECACHE_URLS));
  self.skipWaiting(); // Activate immediately
});
```

### Activate Phase

```javascript
self.addEventListener('activate', (event) => {
  // Delete old caches
  caches.keys().then(names => 
    names.filter(n => n !== 'school-ms-v3' && n !== 'runtime-cache')
         .forEach(n => caches.delete(n))
  );
  self.clients.claim(); // Take control of all pages
});
```

### Fetch Phase

**Logic:**

1. **Cross-origin Supabase API**: 10s timeout, return 503 on failure
2. **Same-origin API paths**: Network-only, no cache
3. **Static assets**: Network-first, cache successful responses (200 OK)
4. **Fallback**: If network fails, serve from cache; if no cache, return 503

**Code Reference**: Lines 38-110 in `sw.js`

### Background Sync

```javascript
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-offline-data') {
    event.waitUntil(syncOfflineData());
  }
});
```

**IndexedDB Integration**: Opens `school-ms-db` database, reads `offline_queue` store, processes items.

**Current State**: Skeleton implementation. Sync logic relies primarily on `useOfflineSync` hook in React app.

### Push Notifications

**Supported**: Yes

```javascript
self.addEventListener('push', (event) => {
  const data = event.data.json();
  self.registration.showNotification(data.title, {
    body: data.body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
  });
});
```

**Click Handling**: Opens app to URL specified in `data.url`.

---

## Testing Checklist

### Manual Testing

#### 1. Offline Mode Simulation

**Using Browser DevTools:**

- [ ] Open DevTools → Network tab
- [ ] Set throttling to "Offline"
- [ ] Verify toast notification: "Working offline"
- [ ] Navigate to different pages → Should load from cache
- [ ] Attempt to submit form → Should queue operation
- [ ] Re-enable network
- [ ] Verify toast: "Connection restored"
- [ ] Verify queued operations sync (check DB or toast)

#### 2. Service Worker Cache Behavior

- [ ] First load: Check network tab for asset requests
- [ ] Second load: Verify assets load from service worker (size column shows "(ServiceWorker)")
- [ ] Update cache version in `sw.js` → Reload → Verify old cache deleted

#### 3. Slow Network (Throttle)

- [ ] Set throttling to "Slow 3G"
- [ ] Navigate to data-heavy page (e.g., Students list with 100+ rows)
- [ ] Verify loading spinners appear
- [ ] Verify 10s timeout triggers for API calls
- [ ] Verify error handling (503 → offline mode)

#### 4. Simulate 500s (Server Errors)

**Using Browser Extensions (e.g., Requestly, ModHeader):**

- [ ] Intercept Supabase API calls
- [ ] Return 500 Internal Server Error
- [ ] Verify app doesn't crash
- [ ] Verify error toast or fallback UI

#### 5. PWA Installation

**Mobile (Android):**

- [ ] Open app in Chrome
- [ ] Tap "Add to Home Screen"
- [ ] Verify icon appears on home screen
- [ ] Launch from home screen → Verify standalone mode (no browser chrome)

**Desktop (Chrome/Edge):**

- [ ] Click install icon in address bar
- [ ] Verify app opens in standalone window

#### 6. Push Notifications

- [ ] Request notification permission
- [ ] Send test push from backend (e.g., new grade posted)
- [ ] Verify notification appears
- [ ] Click notification → Verify app opens to correct page

### Automated Testing (Future)

**Playwright E2E Tests** (not yet implemented):

```typescript
test('offline mode: queue and sync operations', async ({ page, context }) => {
  await page.goto('/dashboard');
  await context.setOffline(true); // Simulate offline
  await page.fill('[name="student-name"]', 'John Doe');
  await page.click('button[type="submit"]');
  await expect(page.locator('.toast')).toContainText('Saved offline');
  await context.setOffline(false); // Back online
  await expect(page.locator('.toast')).toContainText('Sync complete');
});
```

**Vitest Unit Tests**:

- [ ] Test `isOffline()` detection logic
- [ ] Test `useOfflineSync` queue management
- [ ] Test `withOfflineHandling` wrapper

---

## Known Gaps & Future Work

### Current Limitations

1. **No IndexedDB Usage**: Currently using `localStorage` for offline queue. IndexedDB is only referenced in service worker skeleton code.
   - **Impact**: Storage size limits (~10MB for localStorage vs 50MB+ for IndexedDB)
   - **Recommendation**: Migrate to IndexedDB for production scale

2. **Basic Conflict Resolution**: Last-write-wins only.
   - **Impact**: Data loss if concurrent edits occur offline
   - **Recommendation**: Implement CRDT or operational transforms for critical entities (grades, attendance)

3. **No Sync Status Indicator**: Users can't see pending operation count.
   - **Impact**: Uncertainty about sync status
   - **Recommendation**: Add badge/indicator in app header

4. **Inconsistent Offline UX**: Some forms don't disable properly when offline.
   - **Impact**: Confusing UX (user thinks action succeeded)
   - **Recommendation**: Audit all mutation forms, add `isOffline()` checks

5. **Service Worker Not Fully Utilized**: `syncOfflineOperations()` function is skeleton code.
   - **Impact**: Background sync relies on app being open
   - **Recommendation**: Implement full background sync in service worker

6. **No Retry UI**: Users can't manually retry failed sync operations.
   - **Impact**: Silent failures after 3 auto-retries
   - **Recommendation**: Add "Retry Sync" button in settings/sync status panel

7. **Cache Eviction Strategy**: No proactive cache management.
   - **Impact**: Unbounded runtime cache growth
   - **Recommendation**: Implement LRU cache or size limits in service worker

### Roadmap

| Priority | Feature | Effort | Impact |
|----------|---------|--------|--------|
| **P0** | IndexedDB migration | Medium | High (scale) |
| **P0** | Sync status indicator | Small | High (UX) |
| **P1** | Offline form disabling | Medium | High (UX) |
| **P1** | Full service worker sync | Large | High (reliability) |
| **P2** | Conflict resolution (CRDT) | Large | Medium (edge cases) |
| **P2** | Manual retry UI | Small | Medium (UX) |
| **P3** | Cache size management | Medium | Low (edge cases) |

---

## Operations Guide

### Monitoring Offline Usage

**Metrics to Track:**
- Number of offline operations queued per user
- Sync success/failure rates
- Average time to sync after reconnection
- Cache hit rates for static assets

**Database Query** (sync queue size):

```sql
SELECT 
  COUNT(*) as total_queued,
  status,
  operation_type
FROM offline_sync_queue
WHERE status = 'pending'
GROUP BY status, operation_type;
```

### Troubleshooting

#### Issue: User reports "changes not saving"

**Steps:**

1. Check offline status: `SELECT * FROM offline_sync_queue WHERE user_id = '<uuid>';`
2. Verify `status` and `attempts` fields
3. Check `error_message` if status is `failed`
4. Common causes:
   - Network timeout during sync
   - Auth token expired
   - Validation errors in payload

**Resolution:**
- If `attempts < 3`: Will auto-retry
- If `attempts >= 3`: Manual intervention required (update payload or retry)

#### Issue: Service worker causing blank screen

**Steps:**

1. Instruct user to visit `https://app.com?sw=off`
2. This unregisters service worker and clears caches
3. Page reloads with fresh assets
4. Investigate service worker logs: `chrome://serviceworker-internals/`

**Prevention**: Ensure `sw.js` never caches HTML with long expiry.

#### Issue: Push notifications not working

**Checklist:**

- [ ] User granted notification permission
- [ ] Service worker registered
- [ ] Push subscription active: `navigator.serviceWorker.ready.then(reg => reg.pushManager.getSubscription())`
- [ ] Backend has valid VAPID keys
- [ ] Firewall/network not blocking push endpoint

### Cache Management

**Clear all caches** (user-facing troubleshooting):

```javascript
caches.keys().then(names => {
  names.forEach(name => caches.delete(name));
});
navigator.serviceWorker.getRegistrations().then(regs => {
  regs.forEach(reg => reg.unregister());
});
```

**Update service worker**:

1. Increment cache version in `sw.js`: `CACHE_NAME = 'school-ms-v4'`
2. Deploy new `sw.js`
3. On next visit, old caches are deleted in `activate` event

### Performance Optimization

**Reduce cache size:**
- Exclude large assets from precache (e.g., videos, large PDFs)
- Use image CDN with optimized formats (WebP, AVIF)

**Speed up first load:**
- Minimize precache list (only critical assets)
- Use HTTP/2 push or `<link rel="preload">`

---

## Appendix: File Reference

| File | Purpose |
|------|---------|
| `public/sw.js` | Service worker implementation |
| `public/service-worker.js` | Legacy service worker (unused?) |
| `public/manifest.json` | PWA manifest |
| `src/lib/pwaSetup.ts` | Service worker registration |
| `src/lib/offlineMode.ts` | Offline detection and error handling |
| `src/hooks/useOfflineSync.ts` | React hook for offline sync |
| `supabase/migrations/*offline_sync_queue*` | DB table for sync queue |

---

## Contact & Support

**Questions?** Reach out to:
- **Engineering Lead**: [email]
- **DevOps**: [email]
- **Documentation Issues**: File a PR or issue in repo

**Last Review**: 2025-10-25  
**Next Review**: Q1 2026 (after CRDT implementation)
