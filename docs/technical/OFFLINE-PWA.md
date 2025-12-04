# Offline PWA Architecture

## Overview

BrightPath is a **Progressive Web App (PWA)** with comprehensive offline support, enabling users to work without an internet connection.

## Components

### Service Worker

**File:** `public/sw.js`

- Caches static assets (HTML, CSS, JS, images)
- Implements cache strategies (network-first, cache-first)
- Handles background sync
- Manages offline queue

**Cache Strategies:**
- **Network First** - Dynamic content (API calls)
- **Cache First** - Static assets (images, fonts)
- **Stale While Revalidate** - Frequently updated content

### IndexedDB Storage

**Database:** `BrightPathOffline`

**Stores:**
- `students` - Student data
- `staff` - Staff data
- `courses` - Course data
- `offline_queue` - Queued operations

### Offline Queue

Operations queued when offline:
- Create/update/delete operations
- Payment transactions
- Attendance entries
- Grade submissions

**Sync Process:**
1. Operations queued in IndexedDB
2. Background sync triggered on reconnect
3. Operations executed in order
4. Success/failure handling

## Implementation

### Offline Detection

```typescript
import { isOffline } from '@/lib/offlineMode';

if (isOffline()) {
  // Use offline data
}
```

### Offline Queries

```typescript
import { useOfflineQuery } from '@/hooks/useOfflineQuery';

const { data } = useOfflineQuery({
  queryKey: ['students'],
  queryFn: fetchStudents,
  storeName: 'students',
});
```

### Offline Mutations

```typescript
import { useOfflineMutation } from '@/hooks/useOfflineMutation';

const { mutate } = useOfflineMutation(createStudent);

mutate(studentData); // Queues if offline, executes when online
```

## Features

### Offline Capabilities

- ✅ View cached data
- ✅ Create/update records (queued)
- ✅ Work with local data
- ✅ Automatic sync on reconnect

### Limitations

- ❌ Real-time updates (when offline)
- ❌ Payment processing (requires online)
- ❌ Bulk operations (requires online)

## PWA Features

- **Installable** - Can be installed on devices
- **Offline Support** - Works without internet
- **Background Sync** - Syncs when connection restored
- **Push Notifications** - (Future feature)

For installation, see [LOCAL-SETUP.md](LOCAL-SETUP.md).

