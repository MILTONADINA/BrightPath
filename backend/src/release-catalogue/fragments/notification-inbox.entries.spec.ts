/**
 * Feature 09 inbox: one exact DISABLED release-catalogue entry for each of the
 * three routes, each passing the catalogue's own entry rules, and the same
 * entries carried by the shared catalogue.
 */
import 'reflect-metadata';
import { authenticationClassFindings } from '../../common/release-operation-authentication-class.helper';
import {
  validateCatalogue,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { NotificationController } from '../../notifications/notification.controller';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { NOTIFICATION_INBOX_CATALOGUE_ENTRIES } from './notification-inbox.entries';

const entries = NOTIFICATION_INBOX_CATALOGUE_ENTRIES;

const mounted = (['getNotifications', 'getUnreadCount', 'markAsRead'] as const)
  .flatMap((handler) =>
    handlerBindings(
      NotificationController,
      NotificationController.prototype[handler],
    ),
  )
  .sort();

describe('notification inbox release-catalogue entries', () => {
  it('holds exactly one entry for each of the three routes', () => {
    expect(mounted).toEqual([
      'GET /api/v1/notifications',
      'GET /api/v1/notifications/unread-count',
      'POST /api/v1/notifications/:id/read',
    ]);
    expect(entries.map((entry) => entry.binding).sort()).toEqual(mounted);
  });

  it('passes the catalogue entry, authentication-class and dependency rules', () => {
    expect(entries.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(authenticationClassFindings(entries)).toEqual([]);
    const verdict = validateCatalogue(
      entries,
      mounted.map((binding) => ({ binding, artifact_member: 'backend' })),
      ['backend'],
    );
    expect(verdict.findings).toEqual([]);
  });

  it('states own-row, tenant-bound operations; only mark-read writes', () => {
    expect(entries).toHaveLength(3);
    for (const entry of entries) {
      const writes = entry.binding.startsWith('POST ');
      expect(entry).toMatchObject({
        requirement_id: 'BP-COMMS-READ-ACK-001',
        scope_kind: 'TENANT',
        authentication_class: 'USER',
        effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
        idempotency: writes ? 'INTENT_ID' : 'NONE',
        gates: [
          'supabase-session',
          'recipient-predicate',
          'tenant-predicate',
          writes ? 'intent-idempotency' : 'read-only',
          'manifest-admission',
        ],
      });
    }
  });

  it('is carried unchanged by the shared catalogue, with no id or binding taken twice', () => {
    expect(entries).toHaveLength(3);
    for (const entry of entries) {
      const shared = RELEASE_CATALOGUE_ENTRIES.filter(
        (candidate) =>
          candidate.catalogue_operation_id === entry.catalogue_operation_id ||
          candidate.binding === entry.binding,
      );
      expect(shared).toEqual([entry]);
    }
  });

  it('leaves all three disabled: nothing admitted means refused', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    expect(mounted).toHaveLength(3);
    for (const binding of mounted) {
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set() }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        // Listed and not admitted, which an unlisted binding would not answer.
        reason: 'NOT_ADMITTED',
      });
    }
  });
});
