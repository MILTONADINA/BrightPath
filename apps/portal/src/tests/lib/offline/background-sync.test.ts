/**
 * Tests for src/lib/offline/background-sync.ts
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

// Mock dynamic imports used by queueAttendanceSync / queueGradeSync / queueMessageSync
vi.mock('@/lib/offline/indexedDB', () => ({
  OfflineCache: { save: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('@/lib/offline/sync-service', () => ({
  syncService: { queueAction: vi.fn().mockResolvedValue(undefined) },
}));

// ServiceWorkerRegistration is not defined in jsdom — stub it globally so that
// source code accessing ServiceWorkerRegistration.prototype doesn't throw.
if (typeof ServiceWorkerRegistration === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).ServiceWorkerRegistration = {
    prototype: {},
  };
}

import {
  registerBackgroundSync,
  isBackgroundSyncSupported,
  getRegisteredSyncTags,
  queueAttendanceSync,
  queueGradeSync,
  queueMessageSync,
} from '@/lib/offline/background-sync';

// Helpers to control navigator stubs
// Note: ServiceWorkerRegistration is not available in jsdom, so we only
// control navigator.serviceWorker and skip prototype manipulation.
function setupServiceWorker(opts: { sw: boolean; sync: boolean; tags?: string[] }) {
  const syncObj = {
    register: vi.fn().mockResolvedValue(undefined),
    getTags: vi.fn().mockResolvedValue(opts.tags ?? []),
  };

  if (opts.sw && opts.sync) {
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { ready: Promise.resolve({ sync: syncObj }) },
      writable: true,
      configurable: true,
    });
    // Stub sync on the prototype if available
    if (typeof ServiceWorkerRegistration !== 'undefined') {
      Object.defineProperty(ServiceWorkerRegistration.prototype, 'sync', {
        value: syncObj,
        writable: true,
        configurable: true,
      });
    }
  } else {
    // Remove serviceWorker from navigator so "serviceWorker" in navigator is false
    Object.defineProperty(navigator, 'serviceWorker', {
      value: undefined,
      writable: true,
      configurable: true,
    });
  }

  return syncObj;
}

afterEach(() => {
  vi.clearAllMocks();
});

// ------------------------------------------------------------------ isBackgroundSyncSupported
describe('isBackgroundSyncSupported', () => {
  it('returns false when serviceWorker is not in navigator', () => {
    setupServiceWorker({ sw: false, sync: false });
    expect(isBackgroundSyncSupported()).toBe(false);
  });
});

// ------------------------------------------------------------------ registerBackgroundSync
describe('registerBackgroundSync', () => {
  it('returns false when serviceWorker not available', async () => {
    setupServiceWorker({ sw: false, sync: false });
    const result = await registerBackgroundSync('test-sync');
    expect(result).toBe(false);
  });

  it('returns false when background sync API not available', async () => {
    // sw present but no sync on the registration object
    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        // ready resolves to a registration that has NO sync property
        ready: Promise.resolve({}),
      },
      writable: true,
      configurable: true,
    });
    const result = await registerBackgroundSync('test-sync');
    expect(result).toBe(false);
  });
});

// ------------------------------------------------------------------ getRegisteredSyncTags
describe('getRegisteredSyncTags', () => {
  it('returns empty array when sync not supported', async () => {
    setupServiceWorker({ sw: false, sync: false });
    const tags = await getRegisteredSyncTags();
    expect(tags).toEqual([]);
  });
});

// ------------------------------------------------------------------ queueAttendanceSync
describe('queueAttendanceSync', () => {
  it('resolves without throwing', async () => {
    setupServiceWorker({ sw: false, sync: false });
    const { OfflineCache } = await import('@/lib/offline/indexedDB');
    const { syncService } = await import('@/lib/offline/sync-service');
    vi.mocked(OfflineCache.save).mockResolvedValue(undefined);
    vi.mocked(syncService.queueAction).mockResolvedValue(undefined as any);

    await expect(
      queueAttendanceSync({ class_id: 'c1', student_id: 's1', status: 'present' })
    ).resolves.toBeUndefined();
  });

  it('saves to OfflineCache', async () => {
    setupServiceWorker({ sw: false, sync: false });
    const { OfflineCache } = await import('@/lib/offline/indexedDB');
    const attendance = { class_id: 'c1', student_id: 's1', status: 'present' };
    await queueAttendanceSync(attendance);
    expect(OfflineCache.save).toHaveBeenCalledWith('attendance', attendance);
  });

  it('queues action with create operation', async () => {
    setupServiceWorker({ sw: false, sync: false });
    const { syncService } = await import('@/lib/offline/sync-service');
    await queueAttendanceSync({ class_id: 'c1', student_id: 's1' });
    expect(syncService.queueAction).toHaveBeenCalledWith(
      expect.objectContaining({ operation: 'create', table: 'attendance_records' })
    );
  });
});

// ------------------------------------------------------------------ queueGradeSync
describe('queueGradeSync', () => {
  it('resolves without throwing', async () => {
    setupServiceWorker({ sw: false, sync: false });
    await expect(
      queueGradeSync({ student_id: 's1', score: 85 })
    ).resolves.toBeUndefined();
  });

  it('uses "update" operation when grade has an id', async () => {
    setupServiceWorker({ sw: false, sync: false });
    const { syncService } = await import('@/lib/offline/sync-service');
    await queueGradeSync({ id: 'g1', student_id: 's1', score: 90 });
    expect(syncService.queueAction).toHaveBeenCalledWith(
      expect.objectContaining({ operation: 'update' })
    );
  });

  it('uses "create" operation when grade has no id', async () => {
    setupServiceWorker({ sw: false, sync: false });
    const { syncService } = await import('@/lib/offline/sync-service');
    await queueGradeSync({ student_id: 's1', score: 90 });
    expect(syncService.queueAction).toHaveBeenCalledWith(
      expect.objectContaining({ operation: 'create' })
    );
  });
});

// ------------------------------------------------------------------ queueMessageSync
describe('queueMessageSync', () => {
  it('resolves without throwing', async () => {
    setupServiceWorker({ sw: false, sync: false });
    await expect(
      queueMessageSync({ recipient_id: 'u1', body: 'Hello' })
    ).resolves.toBeUndefined();
  });

  it('queues action with messages table', async () => {
    setupServiceWorker({ sw: false, sync: false });
    const { syncService } = await import('@/lib/offline/sync-service');
    await queueMessageSync({ recipient_id: 'u1', body: 'Hello' });
    expect(syncService.queueAction).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'messages' })
    );
  });
});
