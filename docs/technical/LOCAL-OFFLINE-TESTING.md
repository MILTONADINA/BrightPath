# Local Offline Testing Guide

This guide explains how to test offline PWA functionality locally.

## Prerequisites

- Local Supabase running (see [LOCAL-SETUP.md](LOCAL-SETUP.md))
- Development server running (`npm run dev`)
- Chrome browser with DevTools

## Testing Offline Functionality

### 1. Start Local Services

```powershell
# Terminal 1: Start Supabase
supabase start

# Terminal 2: Start dev server
npm run dev
```

### 2. Install PWA

1. Open Chrome and navigate to `http://localhost:8080`
2. Open Chrome DevTools (F12)
3. Go to **Application** tab
4. Check **Service Workers** section - should show registered service worker
5. Check **Manifest** section - should show PWA manifest
6. Click the **Install** button in Chrome's address bar (if available)
   - Or use Chrome menu → "Install BrightPath..."

### 3. Test Offline Mode

#### Simulate Offline Network

1. Open Chrome DevTools (F12)
2. Go to **Network** tab
3. Select **Offline** from the throttling dropdown
   - Or check "Offline" checkbox in Network conditions

#### Test Offline Features

**Attendance Marking:**
1. Log in as a teacher
2. Go to Attendance page
3. Mark attendance for students (while offline)
4. Verify data is queued locally
5. Check **Application** → **IndexedDB** → `BrightPathOffline` → `offline_queue`
6. Go back online (uncheck "Offline" in Network tab)
7. Verify attendance syncs automatically

**Grade Entry:**
1. Log in as a teacher
2. Go to Grade Entry page
3. Enter grades (while offline)
4. Verify grades are queued
5. Go back online
6. Verify grades sync

**Message Drafts:**
1. Log in as any user
2. Go to Messages
3. Compose a message (while offline)
4. Verify draft is saved locally
5. Go back online
6. Verify message sends

### 4. Verify Service Worker

**Check Service Worker Status:**
1. DevTools → **Application** → **Service Workers**
2. Should show:
   - Status: "activated and is running"
   - Source: `http://localhost:8080/sw.js`

**Test Cache:**
1. DevTools → **Application** → **Cache Storage**
2. Should show cached assets:
   - Static assets (JS, CSS, images)
   - API responses (if cache-first strategy)

**Unregister Service Worker (for testing):**
1. DevTools → **Application** → **Service Workers**
2. Click "Unregister"
3. Refresh page to re-register

### 5. Test Sync Status

**Check Sync Indicator:**
1. Look for sync status indicator in UI (usually top-right)
2. Should show:
   - "Online" when connected
   - "Offline" when disconnected
   - "Syncing..." when reconnecting
   - "Sync complete" after sync

**Check Sync Queue:**
1. DevTools → **Application** → **IndexedDB** → `BrightPathOffline`
2. Check `offline_queue` table
3. Should show queued operations when offline
4. Should be empty after successful sync

### 6. Test Conflict Resolution

**Simulate Conflict:**
1. Open app in two browser windows (same user)
2. Go offline in both
3. Edit the same record in both windows
4. Go online in both
5. Verify conflict resolution:
   - Last write wins, OR
   - User is prompted to resolve conflict

### 7. Test Background Sync

**Test Background Sync:**
1. Queue operations while offline
2. Close browser tab (but keep browser open)
3. Go back online
4. Service worker should sync in background
5. Reopen app and verify data is synced

## Debugging Offline Issues

### Check Service Worker Logs

1. DevTools → **Application** → **Service Workers**
2. Click service worker URL
3. Check **Console** tab for service worker logs

### Check IndexedDB

1. DevTools → **Application** → **IndexedDB**
2. Expand `BrightPathOffline`
3. Check tables:
   - `offline_queue` - Queued operations
   - `students` - Cached student data
   - `staff` - Cached staff data
   - etc.

### Check Network Tab

1. DevTools → **Network** tab
2. Filter by "Offline" or "Failed"
3. Check which requests fail when offline
4. Verify they're queued for retry

### Common Issues

**Service Worker Not Registering:**
- Check browser console for errors
- Verify `public/sw.js` exists
- Check service worker scope matches app URL

**Offline Queue Not Working:**
- Check IndexedDB is accessible
- Verify `offlineQueue.ts` is imported
- Check browser console for errors

**Sync Not Triggering:**
- Verify network status detection
- Check service worker is active
- Verify background sync is enabled

## Testing Checklist

- [ ] Service worker registers on page load
- [ ] App works when network is offline
- [ ] Attendance can be marked offline
- [ ] Grades can be entered offline
- [ ] Messages can be drafted offline
- [ ] Data syncs when network returns
- [ ] Sync status indicator works
- [ ] Conflicts are resolved correctly
- [ ] Background sync works
- [ ] Cached data loads when offline
- [ ] Service worker updates correctly

## Performance Testing

**Test Cache Performance:**
1. Load app online (populates cache)
2. Go offline
3. Measure page load time
4. Should be fast (served from cache)

**Test Sync Performance:**
1. Queue 100+ operations offline
2. Go online
3. Measure sync time
4. Should complete within reasonable time (< 30 seconds)

## Browser Compatibility

Test offline functionality in:
- [ ] Chrome (Desktop)
- [ ] Chrome (Android)
- [ ] Edge (Desktop)
- [ ] Safari (iOS) - Limited PWA support
- [ ] Firefox (Desktop) - Limited service worker support

## References

- [Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API)
- [Background Sync API](https://developer.mozilla.org/en-US/docs/Web/API/Background_Sync_API)

