import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';

interface CacheEntry {
  value: unknown;
  /** Epoch ms after which the entry is expired; null = no TTL. */
  expiresAt: number | null;
}

/**
 * CacheService — in-process, per-instance best-effort cache (Render→Vercel
 * Phase 3). Replaces RedisService for non-pub/sub caching so consumers no
 * longer depend on ioredis. Bounded LRU (insertion-order Map) + per-key TTL +
 * lazy expiry on read + a lightweight periodic sweep.
 *
 * The async method signatures intentionally mirror RedisService.get/set/del/
 * delPattern/exists so consumers swap the injected dependency with no call-site
 * changes. Being per-instance, this is purely best-effort: cache misses on a
 * cold instance are expected and safe for every current consumer.
 */
@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {
  private readonly store = new Map<string, CacheEntry>();

  private static readonly MAX_ENTRIES = 5000;
  private static readonly SWEEP_INTERVAL_MS = 60_000;

  private sweepTimer?: ReturnType<typeof setInterval>;

  onModuleInit(): void {
    this.sweepTimer = setInterval(
      () => this.sweep(),
      CacheService.SWEEP_INTERVAL_MS,
    );
    // Never hold the process / serverless instance open for the sweep timer.
    this.sweepTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = undefined;
    }
  }

  /** Always true — an in-process cache is always reachable. */
  isAvailable(): boolean {
    return true;
  }

  // The methods below are synchronous internally but expose a Promise API so
  // CacheService is a drop-in for the former async Redis facade (callers
  // `await` them). Returning Promise.resolve(...) keeps that contract without a
  // no-op `await` (which @typescript-eslint/require-await would reject).

  get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry || this.isExpired(entry)) {
      if (entry) this.store.delete(key);
      return Promise.resolve(null);
    }
    // LRU touch: re-insert to move to the most-recently-used position.
    this.store.delete(key);
    this.store.set(key, entry);
    return Promise.resolve(entry.value as T);
  }

  set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const expiresAt =
      ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null;
    // Delete first so a re-set moves the key to the MRU position.
    this.store.delete(key);
    this.store.set(key, { value, expiresAt });
    this.evictIfNeeded();
    return Promise.resolve();
  }

  del(key: string): Promise<void> {
    this.store.delete(key);
    return Promise.resolve();
  }

  /**
   * Delete keys matching a glob-ish pattern. Supports a single `*` wildcard:
   * `prefix:*` → prefix match, `*:suffix` → suffix match, `a*b` → starts/ends,
   * a bare `*` → clear all, otherwise an exact-key delete.
   */
  delPattern(pattern: string): Promise<void> {
    if (!pattern.includes('*')) {
      this.store.delete(pattern);
      return Promise.resolve();
    }
    const matches = this.buildMatcher(pattern);
    for (const key of [...this.store.keys()]) {
      if (matches(key)) this.store.delete(key);
    }
    return Promise.resolve();
  }

  exists(key: string): Promise<boolean> {
    const entry = this.store.get(key);
    if (!entry || this.isExpired(entry)) {
      if (entry) this.store.delete(key);
      return Promise.resolve(false);
    }
    return Promise.resolve(true);
  }

  /** Current entry count — exposed for tests / introspection. */
  get size(): number {
    return this.store.size;
  }

  // ── internals ──

  private isExpired(entry: CacheEntry): boolean {
    return entry.expiresAt !== null && Date.now() >= entry.expiresAt;
  }

  private evictIfNeeded(): void {
    while (this.store.size > CacheService.MAX_ENTRIES) {
      // Map preserves insertion order → first key is the least-recently-used.
      const oldest = this.store.keys().next().value;
      if (oldest === undefined) break;
      this.store.delete(oldest);
    }
  }

  private sweep(): void {
    for (const [key, entry] of this.store) {
      if (this.isExpired(entry)) this.store.delete(key);
    }
  }

  private buildMatcher(pattern: string): (key: string) => boolean {
    const star = pattern.indexOf('*');
    const prefix = pattern.slice(0, star);
    const suffix = pattern.slice(star + 1);
    if (prefix === '' && suffix === '') return () => true;
    return (key: string) => key.startsWith(prefix) && key.endsWith(suffix);
  }
}
