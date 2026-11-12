/**
 * US-87.12 / FR-021 web cached-view boundary for tertiary exam views.
 *
 * Rules enforced here (feature 87 'Security, Privacy & Offline'):
 * - Only a view the backend manifest names with mode 'cached' may be stored.
 *   Nothing is cached by default; results, custody, reports, publication and
 *   settlement are connected-only and never reach this module.
 * - Each entry is bound to the exact principal, tenant and school (portal
 *   organization) and to the manifest policy version, and carries an expiry.
 *   A read under any other binding purges the cache; a read after expiry or
 *   under a changed policy version drops the entry.
 * - An uncached first load offline returns 'uncached' so the screen shows the
 *   connected path, never an empty "offline" success.
 * - Payloads holding a private signed URL are refused. This module stores
 *   read data only; it never queues or replays a write.
 * - purgeTertiaryExamViewCache() clears every entry on logout, principal
 *   switch, revocation or device loss.
 */
import type {
  TertiaryCacheableViewKey,
  TertiaryViewManifest,
  TertiaryViewPurgeEvent,
} from '@/lib/api/tertiary-exams-results/types';

const PREFIX = 'bp.tertiaryExamView.v1:';

export interface TertiaryExamViewBinding {
  principalId: string;
  tenantId: string;
  /** Portal organization (school) id; null is never a wildcard and refuses caching. */
  schoolId: string | null;
}

interface StoredEntry {
  v: 1;
  viewKey: TertiaryCacheableViewKey;
  principalId: string;
  tenantId: string;
  schoolId: string;
  policyVersion: number;
  storedAt: string;
  expiresAt: string;
  maxStaleSeconds: number;
  data: unknown;
}

export type TertiaryExamCacheWriteResult =
  | { stored: true; expiresAt: string }
  | {
      stored: false;
      reason:
        | 'NOT_IN_MANIFEST'
        | 'CONNECTED_ONLY'
        | 'BINDING_MISMATCH'
        | 'NO_SCHOOL'
        | 'EXPIRED'
        | 'SIGNED_URL'
        | 'STORAGE_UNAVAILABLE';
    };

export type TertiaryExamCacheReadResult =
  | {
      status: 'hit';
      data: unknown;
      lastUpdated: string;
      expiresAt: string;
      policyVersion: number;
      stale: boolean;
    }
  | { status: 'uncached' | 'expired' | 'version_changed' | 'connected_only' | 'denied_binding' };

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function keyFor(viewKey: TertiaryCacheableViewKey): string {
  return `${PREFIX}${viewKey}`;
}

const SIGNED_URL_PATTERN =
  /(\/storage\/v1\/object\/sign\/|[?&](token|signature|sig|x-amz-signature|x-goog-signature|se|sp)=)/i;

/** True when any string inside the payload looks like a private signed URL. */
export function containsSignedUrl(value: unknown, depth = 0): boolean {
  if (depth > 12) return true; // refuse unexpectedly deep payloads
  if (typeof value === 'string') return /^https?:\/\//i.test(value) && SIGNED_URL_PATTERN.test(value);
  if (Array.isArray(value)) return value.some((v) => containsSignedUrl(v, depth + 1));
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some((v) => containsSignedUrl(v, depth + 1));
  }
  return false;
}

function sameBinding(entry: StoredEntry, binding: TertiaryExamViewBinding): boolean {
  return (
    entry.principalId === binding.principalId &&
    entry.tenantId === binding.tenantId &&
    binding.schoolId !== null &&
    entry.schoolId === binding.schoolId
  );
}

export function cacheTertiaryExamView(args: {
  manifest: TertiaryViewManifest;
  binding: TertiaryExamViewBinding;
  viewKey: TertiaryCacheableViewKey;
  data: unknown;
  now?: Date;
}): TertiaryExamCacheWriteResult {
  const { manifest, binding, viewKey, data } = args;
  const now = args.now ?? new Date();
  const entry = manifest.views.find((v) => v.view_key === viewKey);
  if (!entry) return { stored: false, reason: 'NOT_IN_MANIFEST' };
  if (entry.mode !== 'cached' || !entry.expires_at || entry.policy_version === null) {
    return { stored: false, reason: 'CONNECTED_ONLY' };
  }
  if (manifest.principal_id !== binding.principalId || manifest.tenant_id !== binding.tenantId) {
    return { stored: false, reason: 'BINDING_MISMATCH' };
  }
  if (!binding.schoolId) return { stored: false, reason: 'NO_SCHOOL' };
  if (Date.parse(entry.expires_at) <= now.getTime()) return { stored: false, reason: 'EXPIRED' };
  if (containsSignedUrl(data)) return { stored: false, reason: 'SIGNED_URL' };
  const store = storage();
  if (!store) return { stored: false, reason: 'STORAGE_UNAVAILABLE' };
  const record: StoredEntry = {
    v: 1,
    viewKey,
    principalId: binding.principalId,
    tenantId: binding.tenantId,
    schoolId: binding.schoolId,
    policyVersion: entry.policy_version,
    storedAt: now.toISOString(),
    expiresAt: entry.expires_at,
    maxStaleSeconds: entry.max_stale_seconds ?? 0,
    data,
  };
  try {
    store.setItem(keyFor(viewKey), JSON.stringify(record));
  } catch {
    return { stored: false, reason: 'STORAGE_UNAVAILABLE' };
  }
  return { stored: true, expiresAt: entry.expires_at };
}

function parse(raw: string | null): StoredEntry | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as StoredEntry;
    return value && value.v === 1 ? value : null;
  } catch {
    return null;
  }
}

/**
 * Read a cached view. `manifest` is the current manifest when connected, or
 * null when offline; with a manifest the stored policy version must match.
 */
export function readTertiaryExamView(args: {
  binding: TertiaryExamViewBinding;
  viewKey: TertiaryCacheableViewKey;
  manifest: TertiaryViewManifest | null;
  now?: Date;
}): TertiaryExamCacheReadResult {
  const { binding, viewKey, manifest } = args;
  const now = args.now ?? new Date();
  const store = storage();
  if (!store) return { status: 'uncached' };
  const key = keyFor(viewKey);
  const entry = parse(store.getItem(key));
  if (!entry) {
    store.removeItem(key);
    return { status: 'uncached' };
  }
  if (!sameBinding(entry, binding)) {
    purgeTertiaryExamViewCache('principal_switch');
    return { status: 'denied_binding' };
  }
  if (Date.parse(entry.expiresAt) <= now.getTime()) {
    store.removeItem(key);
    return { status: 'expired' };
  }
  if (manifest) {
    if (manifest.principal_id !== binding.principalId || manifest.tenant_id !== binding.tenantId) {
      purgeTertiaryExamViewCache('principal_switch');
      return { status: 'denied_binding' };
    }
    const current = manifest.views.find((v) => v.view_key === viewKey);
    if (!current || current.mode !== 'cached') {
      store.removeItem(key);
      return { status: 'connected_only' };
    }
    if (current.policy_version !== entry.policyVersion) {
      store.removeItem(key);
      return { status: 'version_changed' };
    }
  }
  const staleAt = Date.parse(entry.storedAt) + entry.maxStaleSeconds * 1000;
  return {
    status: 'hit',
    data: entry.data,
    lastUpdated: entry.storedAt,
    expiresAt: entry.expiresAt,
    policyVersion: entry.policyVersion,
    stale: now.getTime() > staleAt,
  };
}

let lastPurge: { event: TertiaryViewPurgeEvent; at: string } | null = null;

/** Clear every cached tertiary exam view. Returns the number of entries removed. */
export function purgeTertiaryExamViewCache(event: TertiaryViewPurgeEvent = 'logout'): number {
  const store = storage();
  lastPurge = { event, at: new Date().toISOString() };
  if (!store) return 0;
  const keys: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const k = store.key(i);
    if (k && k.startsWith(PREFIX)) keys.push(k);
  }
  keys.forEach((k) => store.removeItem(k));
  return keys.length;
}

export function lastTertiaryExamViewPurge() {
  return lastPurge;
}
