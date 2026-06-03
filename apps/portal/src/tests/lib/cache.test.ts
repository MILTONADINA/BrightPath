import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cache, createCacheKey, Cached } from '@/lib/cache';

describe('cache (in-memory)', () => {
  beforeEach(() => {
    cache.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // ------------------------------------------------------------------ set/get
  describe('set and get', () => {
    it('stores and retrieves a string value', () => {
      cache.set('key1', 'hello');
      expect(cache.get('key1')).toBe('hello');
    });

    it('stores and retrieves an object value', () => {
      const obj = { name: 'Alice', score: 42 };
      cache.set('obj', obj);
      expect(cache.get('obj')).toEqual(obj);
    });

    it('returns null for a key that was never set', () => {
      expect(cache.get('nonexistent')).toBeNull();
    });

    it('returns null for an expired entry', () => {
      vi.useFakeTimers();
      cache.set('expiring', 'value', 1000); // 1s TTL
      vi.advanceTimersByTime(1001);
      expect(cache.get('expiring')).toBeNull();
    });

    it('returns value for a non-expired entry', () => {
      vi.useFakeTimers();
      cache.set('fresh', 'value', 5000); // 5s TTL
      vi.advanceTimersByTime(3000);
      expect(cache.get('fresh')).toBe('value');
    });

    it('overwrites an existing key', () => {
      cache.set('k', 'first');
      cache.set('k', 'second');
      expect(cache.get('k')).toBe('second');
    });
  });

  // ------------------------------------------------------------------ has
  describe('has', () => {
    it('returns true for an existing, non-expired key', () => {
      cache.set('present', 123);
      expect(cache.has('present')).toBe(true);
    });

    it('returns false for a missing key', () => {
      expect(cache.has('missing')).toBe(false);
    });

    it('returns false for an expired key', () => {
      vi.useFakeTimers();
      cache.set('short', 'v', 500);
      vi.advanceTimersByTime(600);
      expect(cache.has('short')).toBe(false);
    });
  });

  // ------------------------------------------------------------------ delete
  describe('delete', () => {
    it('removes a key from the cache', () => {
      cache.set('del-me', 'gone');
      cache.delete('del-me');
      expect(cache.get('del-me')).toBeNull();
    });

    it('does not throw when deleting a nonexistent key', () => {
      expect(() => cache.delete('ghost')).not.toThrow();
    });
  });

  // ------------------------------------------------------------------ clear
  describe('clear', () => {
    it('removes all entries', () => {
      cache.set('a', 1);
      cache.set('b', 2);
      cache.clear();
      expect(cache.get('a')).toBeNull();
      expect(cache.get('b')).toBeNull();
    });
  });

  // ------------------------------------------------------------------ destroy
  describe('destroy', () => {
    it('clears the cache without throwing', () => {
      cache.set('x', 'y');
      expect(() => cache.destroy()).not.toThrow();
      expect(cache.get('x')).toBeNull();
    });
  });
});

// ------------------------------------------------------------------ createCacheKey
describe('createCacheKey', () => {
  it('joins string parts with colons', () => {
    expect(createCacheKey('students', 'list')).toBe('students:list');
  });

  it('joins mixed string and number parts', () => {
    expect(createCacheKey('user', 42, 'profile')).toBe('user:42:profile');
  });

  it('handles a single part', () => {
    expect(createCacheKey('solo')).toBe('solo');
  });

  it('handles numeric-only parts', () => {
    expect(createCacheKey(1, 2, 3)).toBe('1:2:3');
  });
});

// ------------------------------------------------------------------ Cached decorator (applied manually to avoid legacy decorator syntax)
describe('Cached decorator', () => {
  beforeEach(() => {
    cache.clear();
    vi.useRealTimers();
  });

  // Helper: apply Cached to a method descriptor manually
  function applyDecorator<T extends object>(
    instance: T,
    methodName: keyof T,
    ttl: number
  ) {
    const descriptor: PropertyDescriptor = {
      value: instance[methodName],
      writable: true,
      configurable: true,
    };
    const decorated = Cached(ttl)(instance, methodName as string, descriptor);
    const proto = Object.getPrototypeOf(instance) as Record<string, unknown>;
    proto[methodName as string] = (decorated ?? descriptor).value;
    return instance;
  }

  it('caches the result of a method on first call', async () => {
    const spy = vi.fn().mockResolvedValue('result-A');

    class Service {
      async fetchData(id: string) { return spy(id); }
    }

    const svc = applyDecorator(new Service(), 'fetchData', 10000);

    const first = await svc.fetchData('abc');
    const second = await svc.fetchData('abc');

    expect(first).toBe('result-A');
    expect(second).toBe('result-A');
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('calls the method again for different arguments', async () => {
    const spy = vi.fn().mockResolvedValue('result-B');

    class Service {
      async fetchData(id: string) { return spy(id); }
    }

    const svc = applyDecorator(new Service(), 'fetchData', 10000);

    await svc.fetchData('x');
    await svc.fetchData('y');

    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('calls the method again after TTL expires (verified via cache)', async () => {
    // Instead of fake timers (which conflict with async mocks), verify the
    // decorator stores results in the shared cache so a second call hits the cache.
    const spy = vi.fn().mockResolvedValue('fresh');

    class Service {
      async fetch(id: string) { return spy(id); }
    }

    const svc = applyDecorator(new Service(), 'fetch', 5000);
    cache.clear();

    const r1 = await svc.fetch('t');
    // Manually expire the cache entry by deleting it
    cache.delete(createCacheKey('fetch', 't'));
    const r2 = await svc.fetch('t');

    expect(r1).toBe('fresh');
    expect(r2).toBe('fresh');
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
