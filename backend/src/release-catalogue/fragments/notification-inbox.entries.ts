/**
 * Release-catalogue entries of the three notification inbox routes (feature 09,
 * "Phone notification inbox").
 *
 * All are DISABLED: a catalogue entry is identity and grants nothing. No
 * manifest, profile or entitlement list names these ids, and their requirement
 * is on the first-school profile's disabled list, so a release runtime refuses
 * all three.
 *
 * Mark-read declares INTENT_ID because a writing entry must: the route honours
 * the Idempotency-Key header through the global interceptor and the phone sends
 * one, but the route does not require it and takes no body intent_id.
 *
 * The release-catalogue build check evaluates release-catalogue.entries.ts as
 * text and refuses a runtime import, so that file carries a literal copy of
 * the block below; the spec beside this file holds the two equal.
 */
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';

const BACKEND_ARTIFACT_MEMBER = 'backend';
const DENIAL_SIGNAL = 'operation_gate_denied_total';

// ---------------------------------------------------------------- copied block
/** Feature 09 inbox. Listing is not admission: nothing below is enabled. */
const NOTIFICATION_INBOX_ACCEPTANCE: readonly string[] = [
  'BP-COMMS-READ-ACK-AC-001',
  'BP-BLUEPRINT-0060-R01-AC-001',
  'BP-BLUEPRINT-0287-R02-AC-001',
  'BP-BLUEPRINT-0478-R05-AC-001',
];

function notificationInboxEntry(
  id: string,
  binding: string,
  effect: 'NONE' | 'ZERO_OR_ONE',
  purpose: string,
  projection: string,
): CatalogueEntry {
  const writes = effect !== 'NONE';
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: 'BP-COMMS-READ-ACK-001',
    acceptance_ids: NOTIFICATION_INBOX_ACCEPTANCE,
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_COMMUNICATION_RECORD',
    effect_class: effect,
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'recipient-predicate',
      'tenant-predicate',
      writes ? 'intent-idempotency' : 'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: writes
      ? 'repeat the mark: a row already read stays read'
      : 'stateless read; no effect to replay',
    purpose,
    resource_scope:
      'only rows whose recipient is the session subject inside the session tenant; no school predicate and no client-supplied scope',
    duty_separation: 'own rows only; no other person is read or changed',
    projection,
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

export const NOTIFICATION_INBOX_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  notificationInboxEntry(
    'notification.inbox.list',
    'GET /api/v1/notifications',
    'NONE',
    'list the caller own in-app notifications',
    'a keyset page of at most 100 items without tenant id, recipient id or stored metadata',
  ),
  notificationInboxEntry(
    'notification.inbox.unread-count',
    'GET /api/v1/notifications/unread-count',
    'NONE',
    'count the caller own unread notifications',
    'one integer',
  ),
  notificationInboxEntry(
    'notification.inbox.mark-read',
    'POST /api/v1/notifications/:id/read',
    'ZERO_OR_ONE',
    'record that the caller has read one of their own notifications',
    'success and whether the row is now read',
  ),
];
// ------------------------------------------------------------ end copied block
