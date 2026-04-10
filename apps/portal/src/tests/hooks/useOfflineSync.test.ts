import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/api/offline', () => ({
  fetchRecordById: vi.fn().mockResolvedValue(null),
  insertRecord: vi.fn().mockResolvedValue(undefined),
  updateRecord: vi.fn().mockResolvedValue(undefined),
  deleteRecord: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/offline/offlineQueue', () => ({
  offlineQueue: {
    getPendingOperations: vi.fn().mockResolvedValue([]),
    addOperation: vi.fn().mockResolvedValue('op-1'),
    removeOperation: vi.fn().mockResolvedValue(undefined),
    updateOperationStatus: vi.fn().mockResolvedValue(undefined),
    updateOperation: vi.fn().mockResolvedValue(undefined),
    getCountByStatus: vi.fn().mockResolvedValue(0),
    getOperationsByStatus: vi.fn().mockResolvedValue([]),
    clearAll: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/lib/offlineMode', () => ({
  isOffline: vi.fn().mockReturnValue(false),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// Define navigator.onLine
Object.defineProperty(navigator, 'onLine', { writable: true, value: true });

import { useOfflineSync } from '@/hooks/useOfflineSync';

describe('useOfflineSync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns expected shape', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current).toHaveProperty('isOnline');
    expect(result.current).toHaveProperty('queuedOperations');
    expect(result.current).toHaveProperty('pendingCount');
    expect(result.current).toHaveProperty('failedCount');
    expect(result.current).toHaveProperty('conflictedCount');
    expect(result.current).toHaveProperty('queueOperation');
    expect(result.current).toHaveProperty('syncQueue');
    expect(result.current).toHaveProperty('isSyncing');
    expect(result.current).toHaveProperty('syncProgress');
    expect(result.current).toHaveProperty('conflictDialog');
    expect(result.current).toHaveProperty('resolveConflict');
    expect(result.current).toHaveProperty('clearConflictDialog');
    expect(result.current).toHaveProperty('retryFailed');
    expect(result.current).toHaveProperty('clearQueue');
  });

  it('isOnline is a boolean', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.isOnline).toBe('boolean');
  });

  it('isSyncing is false initially', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current.isSyncing).toBe(false);
  });

  it('queuedOperations is an array', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(Array.isArray(result.current.queuedOperations)).toBe(true);
  });

  it('pendingCount is a number', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.pendingCount).toBe('number');
  });

  it('syncProgress has current and total', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current.syncProgress).toHaveProperty('current');
    expect(result.current.syncProgress).toHaveProperty('total');
  });

  it('conflictDialog is null initially', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(result.current.conflictDialog).toBeNull();
  });

  it('queueOperation is a function', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.queueOperation).toBe('function');
  });

  it('syncQueue is a function', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.syncQueue).toBe('function');
  });

  it('clearQueue is a function', () => {
    const { result } = renderHook(() => useOfflineSync());
    expect(typeof result.current.clearQueue).toBe('function');
  });
});
