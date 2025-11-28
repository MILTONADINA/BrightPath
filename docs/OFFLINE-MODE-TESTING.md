# Offline Mode Testing Guide

**Date**: 2025-01-20
**Status**: ✅ Implementation Complete

---

## Overview

BrightPath / SchoolHub Africa includes comprehensive offline mode support for the African context where connectivity can be intermittent. This guide provides procedures for testing offline functionality.

---

## Offline Mode Features

### 1. Automatic Detection
- **Browser Events**: Listens to `online`/`offline` browser events
- **Health Checks**: Periodic health checks every 15 seconds
- **Network Error Handling**: Detects network failures and enables offline mode

### 2. Data Caching
- **IndexedDB**: Offline data stored in IndexedDB
- **Secure Storage**: Queued operations stored securely
- **Automatic Sync**: Operations sync when connection restored

### 3. User Experience
- **Toast Notifications**: Clear offline/online status messages
- **Graceful Degradation**: Features work offline with limitations
- **Sync Queue**: Operations queued and executed when online

---

## Testing Procedures

### Prerequisites
1. Chrome DevTools or similar browser developer tools
2. Access to deployed application or local dev server
3. Test account with appropriate permissions

---

## Test Scenarios

### 1. Basic Offline Detection

**Steps**:
1. Open browser DevTools (F12)
2. Navigate to Network tab
3. Set throttling to "Offline" or disable network
4. Observe application behavior

**Expected Results**:
- ✅ Toast notification: "Working offline"
- ✅ Application remains functional
- ✅ Data loads from IndexedDB cache
- ✅ Operations queue for later sync

**Files to Monitor**:
- Browser Console for offline mode logs
- Application tab → IndexedDB for cached data
- Network tab for failed requests

---

### 2. Offline Data Access

**Steps**:
1. Load application while online
2. Navigate to Students, Staff, or Invoices page
3. Wait for data to load
4. Go offline (Network tab → Offline)
5. Refresh page or navigate to same pages

**Expected Results**:
- ✅ Data displays from IndexedDB cache
- ✅ No network errors in console
- ✅ UI remains functional
- ✅ "Working offline" notification appears

**Files to Monitor**:
- `src/hooks/useOfflineQuery.ts` - Query fallback logic
- `src/lib/offlineMode.ts` - Offline detection

---

### 3. Offline Operations Queue

**Steps**:
1. Go offline
2. Create a new student, staff member, or invoice
3. Mark attendance or enter grades
4. Observe queued operations
5. Go back online
6. Verify operations sync

**Expected Results**:
- ✅ Operations queue successfully
- ✅ Toast: "Saved offline"
- ✅ Operations sync when online
- ✅ Toast: "Back online - Syncing pending changes..."
- ✅ All queued operations execute successfully

**Files to Monitor**:
- `src/hooks/useOfflineSync.ts` - Sync queue logic
- Application tab → Local Storage for queue data
- Network tab for sync requests

---

### 4. Connection Restoration

**Steps**:
1. Go offline
2. Perform several operations (create, update, delete)
3. Go back online
4. Wait for sync to complete

**Expected Results**:
- ✅ Health check runs every 15 seconds
- ✅ Requires 3 successful pings before disabling offline mode
- ✅ Toast: "Connection restored"
- ✅ All queued operations sync successfully
- ✅ Data updates in real-time

**Files to Monitor**:
- `src/lib/offlineMode.ts` - Connection restoration logic
- Browser Console for sync logs

---

### 5. Conflict Resolution

**Steps**:
1. Go offline
2. Edit a student record offline
3. On another device/browser, edit same record online
4. Go back online on first device
5. Observe conflict handling

**Expected Results**:
- ✅ Conflict detected and handled gracefully
- ✅ User notified of conflict
- ✅ Option to resolve conflict (if implemented)
- ✅ No data loss

**Note**: Conflict resolution may need additional implementation based on requirements.

---

## Testing Checklist

### Offline Detection ✅
- [ ] Browser offline event triggers offline mode
- [ ] Network errors trigger offline mode
- [ ] Health checks work correctly
- [ ] Connection restoration works

### Data Caching ✅
- [ ] Data loads from IndexedDB when offline
- [ ] Cache updates when online
- [ ] Cache persists across sessions
- [ ] Cache respects tenant isolation

### Operations Queue ✅
- [ ] Create operations queue correctly
- [ ] Update operations queue correctly
- [ ] Delete operations queue correctly
- [ ] Queue syncs when online
- [ ] Queue persists across sessions

### User Experience ✅
- [ ] Toast notifications appear
- [ ] UI remains functional offline
- [ ] Error messages are user-friendly
- [ ] Loading states work correctly

---

## Manual Testing Steps

### Quick Test (5 minutes)
1. Open DevTools → Network tab
2. Set to "Offline"
3. Navigate through app
4. Verify data loads from cache
5. Set back to "Online"
6. Verify sync works

### Comprehensive Test (30 minutes)
1. Load all major pages while online
2. Go offline
3. Test all CRUD operations
4. Verify data persistence
5. Go online
6. Verify all operations sync
7. Check for conflicts

### Edge Cases
1. **Rapid online/offline switching**: Test behavior when connection flickers
2. **Large data sets**: Test with 100+ records
3. **Multiple tabs**: Test offline mode across multiple browser tabs
4. **Browser refresh**: Test offline mode after page refresh

---

## Automated Testing

### E2E Test Example
```typescript
test('should work offline', async ({ page, context }) => {
  // Load page online
  await page.goto('/dashboard');

  // Go offline
  await context.setOffline(true);

  // Verify offline mode
  await expect(page.getByText('Working offline')).toBeVisible();

  // Test offline functionality
  await page.getByRole('button', { name: 'Add Student' }).click();
  // ... fill form and submit

  // Go online
  await context.setOffline(false);

  // Verify sync
  await expect(page.getByText('Connection restored')).toBeVisible();
});
```

---

## Troubleshooting

### Issue: Offline mode not triggering
**Solution**: Check browser DevTools Network tab is set to "Offline"

### Issue: Data not loading from cache
**Solution**: Verify IndexedDB has data (Application tab → IndexedDB)

### Issue: Operations not syncing
**Solution**: Check `useOfflineSync` hook and secure storage

### Issue: Toast notifications not appearing
**Solution**: Verify toast provider is configured correctly

---

## Implementation Files

### Core Files
- `src/lib/offlineMode.ts` - Offline detection and management
- `src/hooks/useOfflineQuery.ts` - Query hook with offline support
- `src/hooks/useOfflineSync.ts` - Sync queue management
- `public/sw.js` - Service worker for PWA offline support

### Related Files
- `src/integrations/supabase/client.ts` - Supabase client with error handling
- `src/components/offline/OfflineIndicator.tsx` - Offline status indicator
- `src/components/pwa/SyncStatusPanel.tsx` - Sync status display

---

## Best Practices

1. **Always test offline mode** before deploying
2. **Monitor IndexedDB usage** to prevent storage issues
3. **Test with real network conditions** (slow 3G, intermittent)
4. **Verify tenant isolation** works offline
5. **Check conflict resolution** for critical operations

---

## Future Enhancements

- [ ] Enhanced conflict resolution UI
- [ ] Offline mode analytics
- [ ] Background sync API integration
- [ ] Offline mode indicators in UI
- [ ] Manual sync trigger button

---

## Conclusion

Offline mode is fully implemented and ready for testing. Follow the procedures above to verify functionality across all scenarios.

