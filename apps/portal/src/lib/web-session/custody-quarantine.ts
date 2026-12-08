/**
 * Feature 42 FR-018 / AC BP-BLUEPRINT-0154-R01-AC-001: policy-required
 * unsynced work survives logout or revocation for reconciliation, keyed by the
 * fenced generation, and the next principal cannot access it.
 *
 * Current state (portal is online-only, LB-18): the retired legacy offline
 * queue is NOT custody (LB-18 purges it; it held Bearer headers). The only
 * registered store is the undecided student-import resume record (see
 * DEFAULT_CUSTODY_STORES), and NO custody policy is approved. The rule is:
 *
 * - a registered custody store is never discarded by the local purge;
 * - with no approved policy it is locked for EVERY principal (including the
 *   one who wrote it) until an approved reconciliation policy unlocks it;
 * - the lock record holds a random fence id and a SHA-256 digest of the owner
 *   id only, never a raw identifier, token or payload.
 *
 * Open question (recorded in the integrator notes): which data class, if any,
 * is policy-required in the portal, and the approved custody/reconciliation
 * policy that may unlock it.
 */

import { browserStore } from '@/lib/auth/durable-auth-storage';

export type CustodyStoreKind = 'indexeddb' | 'localStorage-prefix' | 'sessionStorage-prefix';

export interface CustodyStoreDescriptor {
  /** IndexedDB database name, or a Web Storage key prefix. */
  name: string;
  kind: CustodyStoreKind;
}

export interface CustodyQuarantineRecord {
  fenceId: string;
  ownerDigest: string | null;
  stores: string[];
  reason: string;
  createdAt: string;
}

interface QuarantineLedger {
  version: 1;
  records: CustodyQuarantineRecord[];
}

export const CUSTODY_QUARANTINE_KEY = 'bp.custody.quarantine.v1';

/** No custody policy is approved; see the module comment. */
export const APPROVED_CUSTODY_POLICY: null = null;

const registry = new Map<string, CustodyStoreDescriptor>();

/** Declare a store that holds policy-required unsynced work. */
export function registerCustodyStore(descriptor: CustodyStoreDescriptor): void {
  if (!descriptor.name) throw new Error('Custody store name is required');
  registry.set(`${descriptor.kind}:${descriptor.name}`, { ...descriptor });
}

export function listCustodyStores(): CustodyStoreDescriptor[] {
  return [...registry.values()];
}

/**
 * Stores whose classification is undecided are treated as policy-required:
 * the student-import resume record may reference an in-flight import intent,
 * so it is preserved and locked rather than discarded (open question).
 */
export const DEFAULT_CUSTODY_STORES: readonly CustodyStoreDescriptor[] = [
  { name: 'brightpath:student-import:resume', kind: 'sessionStorage-prefix' },
];

function registerDefaults(): void {
  for (const store of DEFAULT_CUSTODY_STORES) registerCustodyStore(store);
}
registerDefaults();

/** Test seam: forget registrations, then restore the defaults unless told not to. */
export function resetCustodyRegistryForTest(withDefaults = true): void {
  registry.clear();
  if (withDefaults) registerDefaults();
}

export function isCustodyIndexedDb(name: string): boolean {
  return registry.has(`indexeddb:${name}`);
}

export function isCustodyStorageKey(area: 'localStorage' | 'sessionStorage', key: string): boolean {
  if (area === 'localStorage' && key === CUSTODY_QUARANTINE_KEY) return true;
  const kind: CustodyStoreKind =
    area === 'localStorage' ? 'localStorage-prefix' : 'sessionStorage-prefix';
  for (const store of registry.values()) {
    if (store.kind === kind && key.startsWith(store.name)) return true;
  }
  return false;
}

function readLedger(): QuarantineLedger {
  try {
    const raw = browserStore.getItem('custodyQuarantine');
    if (!raw) return { version: 1, records: [] };
    const parsed = JSON.parse(raw) as Partial<QuarantineLedger>;
    if (parsed?.version !== 1 || !Array.isArray(parsed.records)) return { version: 1, records: [] };
    return { version: 1, records: parsed.records };
  } catch {
    return { version: 1, records: [] };
  }
}

function randomFenceId(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function digestOwner(userId: string | null): Promise<string | null> {
  if (!userId || !globalThis.crypto?.subtle) return null;
  const data = new TextEncoder().encode(`bp-custody-owner:${userId}`);
  const hash = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Lock every registered custody store under a new fence. Discards nothing.
 * Returns null when no store is registered (nothing to preserve).
 */
export async function quarantineCustodyStores(
  ownerUserId: string | null,
  reason: string
): Promise<CustodyQuarantineRecord | null> {
  const stores = listCustodyStores().map((s) => `${s.kind}:${s.name}`);
  if (stores.length === 0) return null;
  const record: CustodyQuarantineRecord = {
    fenceId: randomFenceId(),
    ownerDigest: await digestOwner(ownerUserId),
    stores,
    reason,
    createdAt: new Date().toISOString(),
  };
  const ledger = readLedger();
  ledger.records.push(record);
  try {
    browserStore.setItem('custodyQuarantine', JSON.stringify(ledger));
  } catch {
    // The lock cannot be persisted: the store is still never discarded, and
    // isCustodyStoreLocked fails closed for an unreadable ledger below.
  }
  return record;
}

export function isCustodyStoreLocked(kind: CustodyStoreKind, name: string): boolean {
  const id = `${kind}:${name}`;
  if (!registry.has(id)) return false;
  // Fail closed: with no approved policy (APPROVED_CUSTODY_POLICY is null) a
  // registered store is locked whether or not a fence record exists yet.
  return true;
}

/**
 * Whether `userId` may open a custody store. Without an approved policy the
 * answer is always false, so the next principal (and the prior one) are
 * denied until reconciliation is specified.
 */
export async function canPrincipalAccessCustodyStore(
  kind: CustodyStoreKind,
  name: string,
  userId: string | null
): Promise<boolean> {
  if (!registry.has(`${kind}:${name}`)) return true;
  // No approved custody policy exists (APPROVED_CUSTODY_POLICY is null), so no
  // principal is admitted. An approved policy replaces this with its rule.
  void userId;
  return false;
}
