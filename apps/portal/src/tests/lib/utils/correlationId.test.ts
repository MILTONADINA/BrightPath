import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  generateCorrelationId,
  getCorrelationId,
  setCorrelationId,
  clearCorrelationId,
  createMutationContext,
} from '@/lib/utils/correlationId';

// sessionStorage mock
const sessionStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: () => { store = {}; },
  };
})();

beforeEach(() => {
  sessionStorageMock.clear();
  sessionStorageMock.getItem.mockClear();
  sessionStorageMock.setItem.mockClear();
  sessionStorageMock.removeItem.mockClear();
  vi.stubGlobal('sessionStorage', sessionStorageMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('generateCorrelationId()', () => {
  it('returns a non-empty string', () => {
    const id = generateCorrelationId();
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(0);
  });

  it('includes a timestamp prefix', () => {
    const before = Date.now();
    const id = generateCorrelationId();
    const after = Date.now();
    const ts = parseInt(id.split('-')[0]);
    expect(ts).toBeGreaterThanOrEqual(before);
    expect(ts).toBeLessThanOrEqual(after);
  });

  it('generates unique IDs on each call', () => {
    const ids = new Set(Array.from({ length: 20 }, generateCorrelationId));
    expect(ids.size).toBe(20);
  });
});

describe('getCorrelationId()', () => {
  it('returns existing correlationId from sessionStorage', () => {
    sessionStorageMock.getItem.mockReturnValueOnce('existing-id-123');
    const id = getCorrelationId();
    expect(id).toBe('existing-id-123');
  });

  it('generates and stores a new ID when none exists', () => {
    const id = getCorrelationId();
    expect(typeof id).toBe('string');
    expect(sessionStorageMock.setItem).toHaveBeenCalledWith('correlationId', id);
  });

  it('returns the same ID on consecutive calls', () => {
    const first = getCorrelationId();
    sessionStorageMock.getItem.mockReturnValueOnce(first);
    const second = getCorrelationId();
    expect(second).toBe(first);
  });
});

describe('setCorrelationId()', () => {
  it('stores the ID in sessionStorage', () => {
    setCorrelationId('my-custom-id');
    expect(sessionStorageMock.setItem).toHaveBeenCalledWith('correlationId', 'my-custom-id');
  });
});

describe('clearCorrelationId()', () => {
  it('removes correlationId from sessionStorage', () => {
    clearCorrelationId();
    expect(sessionStorageMock.removeItem).toHaveBeenCalledWith('correlationId');
  });
});

describe('createMutationContext()', () => {
  it('returns an object with correlationId, operation, timestamp, metadata', () => {
    sessionStorageMock.getItem.mockReturnValueOnce('test-corr-id');
    const ctx = createMutationContext('createStudent', { tenantId: 'abc' });
    expect(ctx.correlationId).toBe('test-corr-id');
    expect(ctx.operation).toBe('createStudent');
    expect(typeof ctx.timestamp).toBe('string');
    expect(ctx.metadata).toEqual({ tenantId: 'abc' });
  });

  it('defaults metadata to empty object', () => {
    sessionStorageMock.getItem.mockReturnValueOnce('corr-id');
    const ctx = createMutationContext('deleteStudent');
    expect(ctx.metadata).toEqual({});
  });

  it('timestamp is a valid ISO string', () => {
    sessionStorageMock.getItem.mockReturnValueOnce('corr-id');
    const ctx = createMutationContext('updateGrade');
    expect(() => new Date(ctx.timestamp)).not.toThrow();
    expect(new Date(ctx.timestamp).toISOString()).toBe(ctx.timestamp);
  });
});
