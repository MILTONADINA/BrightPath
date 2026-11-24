import { createHash } from 'node:crypto';

/**
 * Feature 76 migration step 2 (BP-BLUEPRINT-0462-001) pure helpers.
 *
 * The legacy platform-settings JSON for a tenant (`tenant_admin_settings.value`
 * under key `webhooks`) is an array of webhook configs whose `secret` was
 * stored in plaintext. Migration step 2 moves that secret into the encrypted
 * `webhook_signing_keys` row and removes the field from the JSON (spec lines
 * 218 and 274). This module holds the shape handling so the service stays a
 * thin, tenant-predicated transaction and the JSON never gets parsed twice.
 */

/** The stored settings key that has historically held webhook config arrays. */
export const WEBHOOK_SETTINGS_KEY = 'webhooks';

export type StoredWebhookEntry = Record<string, unknown>;

export interface PlaintextSecretEntry {
  /** Position in the stored array, so stripping cannot reorder other entries. */
  index: number;
  secret: string;
}

/** Outcome of one tenant's migration run; zero counts mean "nothing to do". */
export interface WebhookSecretMigrationReport {
  tenant_id: string;
  settings_found: boolean;
  entries_with_secret: number;
  keys_created: number;
  subscriptions_created: number;
  keys_already_present: number;
  entries_unresolved: number;
}

export function emptyMigrationReport(
  tenantId: string,
): WebhookSecretMigrationReport {
  return {
    tenant_id: tenantId,
    settings_found: false,
    entries_with_secret: 0,
    keys_created: 0,
    subscriptions_created: 0,
    keys_already_present: 0,
    entries_unresolved: 0,
  };
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPlainObject(value: unknown): value is StoredWebhookEntry {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/**
 * Every array position still holding a non-empty plaintext `secret` string.
 * A non-array value has no entries; an entry whose `secret` is null/empty is
 * already free of plaintext and is left alone.
 */
export function plaintextSecretEntries(value: unknown): PlaintextSecretEntry[] {
  if (!Array.isArray(value)) return [];
  const found: PlaintextSecretEntry[] = [];
  value.forEach((entry, index) => {
    if (
      isPlainObject(entry) &&
      typeof entry.secret === 'string' &&
      entry.secret.length > 0
    ) {
      found.push({ index, secret: entry.secret });
    }
  });
  return found;
}

/**
 * A copy of the stored array with `secret` removed at exactly the handled
 * positions. Unhandled positions keep their content (and any secret) so a
 * later, resolvable run can still migrate them; order and every other field
 * are preserved.
 */
export function stripRelocatedSecrets(
  value: unknown[],
  handled: ReadonlySet<number>,
): unknown[] {
  return value.map((entry, index) => {
    if (!handled.has(index) || !isPlainObject(entry)) return entry;
    const copy: StoredWebhookEntry = { ...entry };
    delete copy.secret;
    return copy;
  });
}

/** The school scope named by an entry, used only when no subscription exists. */
export function entryOrganizationId(entry: StoredWebhookEntry): string | null {
  return isUuid(entry.organization_id) ? entry.organization_id : null;
}

/** The events named by an entry, or null when they cannot form a subscription. */
export function entryEvents(entry: StoredWebhookEntry): string[] | null {
  const events = entry.events;
  if (!Array.isArray(events)) return null;
  const named = events.filter(
    (event): event is string => typeof event === 'string' && event.length > 0,
  );
  if (named.length === 0 || named.length !== events.length) return null;
  return named;
}

/** The webhook URL named by an entry, or null when it is not an https URL. */
export function entryUrl(entry: StoredWebhookEntry): string | null {
  return typeof entry.url === 'string' && entry.url.startsWith('https://')
    ? entry.url
    : null;
}

function sha256Hex(...parts: string[]): string {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part);
  return hash.digest('hex');
}

/**
 * Deterministic intent id for a backfilled subscription: the same tenant and
 * URL always yield the same UUID, so a rerun (or a crash between the insert
 * and the key write) cannot create a second subscription.
 */
export function derivedBackfillIntentId(tenantId: string, url: string): string {
  const hex = sha256Hex('brightpath.webhook.secret-migration', tenantId, url);
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

/** The 64-character request digest the subscription contract stores. */
export function backfillRequestDigest(
  tenantId: string,
  url: string,
  events: readonly string[],
): string {
  return sha256Hex(
    'brightpath.webhook.secret-migration.digest',
    tenantId,
    url,
    JSON.stringify(events),
  );
}
