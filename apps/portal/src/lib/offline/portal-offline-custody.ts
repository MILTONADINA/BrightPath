/**
 * Portal and PWA offline boundary (feature 27 FR-006, FR-007, FR-009, FR-010,
 * FR-011, US-27.2, US-27.3; BP-PORTAL-OFFLINE-BOUNDARY-001 and
 * BP-PWA-OFFLINE-BOUNDARY-001).
 *
 * A workflow may hold business data on this device only under an explicit
 * custody approval, and then only as a draft bound to one principal, tenant
 * and leaf school that is purged on sign-out and revocation and never
 * replayed. Owner decision O-27-2: release 1 approves no draft and admits no
 * PWA journey, so both lists below are empty, PWA mode is off, and start-up
 * unregisters every service worker of this origin. Databases are deleted by
 * offline-purge.ts and Cache Storage by legacy-sw-cache-purge.ts, the only
 * modules the INV-STORAGE-009 and INV-SEC-047 source scans let touch them.
 *
 * Changing either list is a release-profile change that needs its own
 * custody record, review and receipt; it is never a code-only edit.
 */
import { purgeAllCacheStorage } from "../legacy-sw-cache-purge";

export interface PortalCustodyApproval {
  readonly workflowId: string;
  readonly dataClass: string;
  readonly maxAgeHours: number;
}

export interface PwaJourneyPartition {
  readonly journeyId: string;
  readonly stores: readonly string[];
  readonly intentTypes: readonly string[];
  readonly cacheResources: readonly string[];
}

/** Approved portal draft custody (O-27-2: none in release 1). */
export const PORTAL_CUSTODY_APPROVALS: readonly PortalCustodyApproval[] = Object.freeze([]);

/** Admitted PWA journeys (O-27-2: PWA subset not claimed in release 1). */
export const PWA_ADMITTED_JOURNEYS: readonly PwaJourneyPartition[] = Object.freeze([]);

export const CUSTODY_KEY_PREFIX = "bp-custody:";

export interface DraftScope {
  readonly principalId: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly workflowId: string;
}

export type DraftSaveResult =
  | { saved: true; label: "Saved on this device only" }
  | { saved: false; reason: "no_custody_approval" | "unbound_scope" | "storage_unavailable" };

interface StoredDraft {
  principalId: string;
  tenantId: string;
  organizationId: string;
  workflowId: string;
  dataClass: string;
  savedAt: number;
  fields: Record<string, string>;
}

function approvalFor(
  workflowId: string,
  dataClass: string,
  approvals: readonly PortalCustodyApproval[],
): PortalCustodyApproval | undefined {
  return approvals.find((a) => a.workflowId === workflowId && a.dataClass === dataClass);
}

/** FR-006: true only for an approved (workflow, data class) pair. */
export function mayPersistLocally(
  workflowId: string,
  dataClass: string,
  approvals: readonly PortalCustodyApproval[] = PORTAL_CUSTODY_APPROVALS,
): boolean {
  return approvalFor(workflowId, dataClass, approvals) !== undefined;
}

/** One key per workflow, principal, tenant and leaf school. */
export function draftKey(scope: DraftScope): string {
  return (
    CUSTODY_KEY_PREFIX +
    [scope.workflowId, scope.principalId, scope.tenantId, scope.organizationId]
      .map(encodeURIComponent)
      .join(":")
  );
}

function storage(): Storage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/**
 * FR-007: save a draft only under an approval and a fully bound scope. Holds
 * only plain form fields: no files, tokens or request headers.
 */
export function saveApprovedDraft(
  scope: DraftScope,
  dataClass: string,
  fields: Record<string, string>,
  now: number,
  approvals: readonly PortalCustodyApproval[] = PORTAL_CUSTODY_APPROVALS,
): DraftSaveResult {
  if (!scope.principalId || !scope.tenantId || !scope.organizationId) {
    return { saved: false, reason: "unbound_scope" };
  }
  if (!approvalFor(scope.workflowId, dataClass, approvals)) {
    return { saved: false, reason: "no_custody_approval" };
  }
  const store = storage();
  if (!store) return { saved: false, reason: "storage_unavailable" };
  const draft: StoredDraft = { ...scope, dataClass, savedAt: now, fields };
  try {
    store.setItem(draftKey(scope), JSON.stringify(draft));
  } catch {
    // Quota exhausted: refuse before the UI says "saved" (Failure Modes).
    return { saved: false, reason: "storage_unavailable" };
  }
  return { saved: true, label: "Saved on this device only" };
}

/**
 * Reads a draft only for the exact bound scope, while its approval still
 * exists and it is younger than the approval's maximum age. Anything else is
 * purged, never trusted.
 */
export function readApprovedDraft(
  scope: DraftScope,
  dataClass: string,
  now: number,
  approvals: readonly PortalCustodyApproval[] = PORTAL_CUSTODY_APPROVALS,
): Record<string, string> | null {
  const store = storage();
  if (!store) return null;
  const key = draftKey(scope);
  const raw = store.getItem(key);
  if (raw === null) return null;
  const approval = approvalFor(scope.workflowId, dataClass, approvals);
  try {
    const draft = JSON.parse(raw) as StoredDraft;
    const bound =
      draft.principalId === scope.principalId &&
      draft.tenantId === scope.tenantId &&
      draft.organizationId === scope.organizationId &&
      draft.dataClass === dataClass;
    const fresh = approval && now - draft.savedAt <= approval.maxAgeHours * 3_600_000;
    if (bound && fresh) return draft.fields;
  } catch {
    // A half-written or foreign value is never trusted.
  }
  store.removeItem(key);
  return null;
}

/** FR-007: discard is local only; it sends nothing. */
export function discardDraft(scope: DraftScope): void {
  storage()?.removeItem(draftKey(scope));
}

/**
 * FR-007: purge every custody draft on sign-out, revocation or profile
 * withdrawal. With `keep`, drafts of that one principal survive (used on load
 * when the same principal is still signed in). Returns the removed count.
 */
export function purgeCustodyDrafts(
  keep?: Pick<DraftScope, "principalId" | "tenantId" | "organizationId">,
  approvals: readonly PortalCustodyApproval[] = PORTAL_CUSTODY_APPROVALS,
): number {
  const store = storage();
  if (!store) return 0;
  const keepSuffix = keep
    ? ":" + [keep.principalId, keep.tenantId, keep.organizationId].map(encodeURIComponent).join(":")
    : null;
  let removed = 0;
  for (let i = store.length - 1; i >= 0; i--) {
    const key = store.key(i);
    if (!key?.startsWith(CUSTODY_KEY_PREFIX)) continue;
    const workflowId = decodeURIComponent(key.slice(CUSTODY_KEY_PREFIX.length).split(":")[0]);
    const stillApproved = approvals.some((a) => a.workflowId === workflowId);
    if (keepSuffix && stillApproved && key.endsWith(keepSuffix)) continue;
    store.removeItem(key);
    removed++;
  }
  return removed;
}

/** FR-011: PWA mode is a profile switch; it is on only with an admitted journey. */
export function pwaModeEnabled(
  journeys: readonly PwaJourneyPartition[] = PWA_ADMITTED_JOURNEYS,
): boolean {
  return journeys.length > 0;
}

/** FR-010: a URL with a signing, token or expiry parameter is a private signed URL. */
export function isSignedPrivateUrl(url: string): boolean {
  if (url.includes("/storage/v1/object/sign/")) return true;
  const query = url.indexOf("?");
  if (query < 0) return false;
  const signed = ["token", "signature", "sig", "x-amz-signature", "x-amz-credential", "x-goog-signature", "expires", "se", "sp", "sv"];
  return [...new URLSearchParams(url.slice(query + 1)).keys()].some((k) =>
    signed.includes(k.toLowerCase()),
  );
}

/** FR-010: cache entries an admitted journey may not hold (all of them while PWA mode is off). */
export function cacheInventoryViolations(
  urls: readonly string[],
  journeys: readonly PwaJourneyPartition[] = PWA_ADMITTED_JOURNEYS,
): string[] {
  const allowed = new Set(journeys.flatMap((j) => j.cacheResources));
  return urls.filter((u) => !pwaModeEnabled(journeys) || isSignedPrivateUrl(u) || !allowed.has(u));
}

export interface OfflineInventory {
  serviceWorkers: number;
  custodyDraftKeys: string[];
}

interface BrowserHandles {
  serviceWorker?: Pick<ServiceWorkerContainer, "getRegistrations"> | null;
  /** Cache Storage for the load purge: `undefined` means the browser's, `null` none. */
  cacheStorage?: Pick<CacheStorage, "keys" | "delete"> | null;
}

function handles(overrides: BrowserHandles = {}): BrowserHandles {
  const pick = <T>(override: T | null | undefined, fallback: () => T | undefined) =>
    override === undefined ? safe(fallback) : override ?? undefined;
  return {
    serviceWorker: pick(overrides.serviceWorker, () =>
      typeof navigator !== "undefined" && "serviceWorker" in navigator ? navigator.serviceWorker : undefined,
    ),
  };
}

function safe<T>(read: () => T | undefined): T | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

/** Local QA inventory dump (Observability: support tooling). Never uploads anything. */
export async function offlineInventory(overrides?: BrowserHandles): Promise<OfflineInventory> {
  const h = handles(overrides);
  const registrations = (await h.serviceWorker?.getRegistrations().catch(() => [])) ?? [];
  const store = storage();
  const custodyDraftKeys: string[] = [];
  for (let i = 0; store && i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(CUSTODY_KEY_PREFIX)) custodyDraftKeys.push(key);
  }
  return {
    serviceWorkers: registrations.length,
    custodyDraftKeys,
  };
}

/**
 * FR-011: with PWA mode off, unregister every service worker of this origin
 * (not only the legacy path), then delete every Cache Storage entry whatever
 * its name ("all stores are purged"; feature 57 FR-029: the stale worker is
 * disabled AND purged), and purge unapproved custody drafts. The cache purge
 * runs after the unregister so a worker cannot refill what was just deleted;
 * a worker still controlling an open tab is cleared again on the next load.
 * Runs on every load next to the legacy cache and database purges;
 * best-effort and never rejects.
 */
export async function enforcePwaModeOff(overrides?: BrowserHandles): Promise<void> {
  if (pwaModeEnabled()) return;
  const h = handles(overrides);
  try {
    const registrations = (await h.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(registrations.map((r) => r.unregister().catch(() => false)));
  } catch {
    // Best-effort; the next load retries.
  }
  await purgeAllCacheStorage(overrides?.cacheStorage);
  purgeCustodyDrafts();
}
