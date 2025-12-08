# Offline PWA

## Progressive Web App Features

BrightPath is built as an offline-first PWA optimized for African connectivity.

### PWA Capabilities

| Feature            | Status |
| ------------------ | ------ |
| Installable        | ✅     |
| Offline capable    | ✅     |
| Push notifications | ✅     |
| Background sync    | ✅     |
| App shortcuts      | ✅     |

## Service Worker

### Caching Strategy

```javascript
// Cache-first for static assets
// Network-first for API with fallback
// IndexedDB for offline data
```

### Cached Resources

- HTML, CSS, JavaScript bundles
- Images and fonts
- API responses (stale-while-revalidate)
- User data for offline access

## Offline Data Flow

```
User Action → IndexedDB Queue → Network Sync → Server
                    ↓
              Display cached data
```

### Mutation Queue

When offline, mutations are queued:

1. User creates/updates data
2. Change stored in IndexedDB
3. UI immediately reflects change
4. Background sync when online
5. Conflict resolution if needed

## IndexedDB Schema

```javascript
// Stores
- students: { id, data, syncStatus }
- grades: { id, data, syncStatus }
- attendance: { id, data, syncStatus }
- pendingMutations: { id, operation, data, timestamp }
```

## Sync Status UI

The app shows sync status indicators:

- 🟢 Synced - All data up to date
- 🟡 Syncing - Upload in progress
- 🔴 Offline - Mutations queued

## Conflict Resolution

1. **Last-write-wins** for simple fields
2. **Server authority** for financial data
3. **User prompt** for complex conflicts

## Mobile Optimization

- Touch-friendly 44px minimum targets
- Reduced motion for battery savings
- Compressed images for slow networks
- Lazy loading for non-critical resources
