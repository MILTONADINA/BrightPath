import 'package:brightpath/core/database/app_database.dart' show AppDatabase;
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

// Feature 73 has 21 functional rows; this lane takes FR-001..FR-011.
// Blueprint 16.1/16.2 (3558..3624) requires server/provider ownership.
// These are containment witnesses, NOT proofs of server or portal behaviour.
// No production line is mutated: lib/ is outside this test-only lane, and no
// row below claims credit or a mutation receipt.
Future<void> refusesDurableProviderOperation(
  String operation,
  Map<String, dynamic> payload,
) async {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final record = SyncOperation(
    id: 'provider-intent',
    type: SyncOperationType.create,
    table: operation,
    entityId: 'provider-account',
    tenantId: 'tenant-a',
    userId: 'principal-a',
    organizationId: 'school-a',
    data: payload,
  );
  final gate = OfflineQueueGate(NativeOfflineBoundary.firstSchoolPortalV1);
  expect(
    () => gate.admit(record),
    throwsA(
      isA<OfflineQueueRefused>().having(
        (error) => error.reason,
        'reason',
        OfflineQueueRefusalReason.notInCatalogue,
      ),
    ),
  );
  // Bypass the presentation/admission gate: the real production Drift store
  // independently refuses an arbitrary provider command before any SQL write.
  // persist() uses no platform storage; only the wall clock is substituted.
  final store = SyncQueueDriftStore(
    database: db,
    clock: () => DateTime.utc(2026, 11, 20),
  );
  await expectLater(
    store.persist([record]),
    throwsA(
      isA<OfflineRecordNotAllowlisted>().having(
        (error) => error.detail,
        'detail',
        'operation $operation/create',
      ),
    ),
  );
  expect(await db.offlineOperationRecordsDao.allRecords(), isEmpty);
}

void main() {
  test(
    'BP-BLUEPRINT-0444-001 FR-001 NOT_PROVEN (NestJS single-use OAuth start binding and PKCE require backend proof)',
    () => refusesDurableProviderOperation('integration_oauth_start', {
      'provider': 'google-classroom',
      'state': 'state-canary',
      'redirect': 'https://example.invalid/callback',
    }),
  );
  test(
    'BP-BLUEPRINT-0444-001 FR-002 NOT_PROVEN (NestJS callback atomic consume and pre-provider refusal require backend proof)',
    () => refusesDurableProviderOperation('integration_oauth_callback', {
      'state': 'consumed-state',
      'code': 'code-canary',
    }),
  );
  test(
    'BP-BLUEPRINT-0444-001 FR-003 NOT_PROVEN (server encryption and all response log and redirect token sinks require backend proof)',
    () => refusesDurableProviderOperation('integration_provider_tokens', {
      'access_token': 'access-canary',
      'refresh_token': 'refresh-canary',
    }),
  );
  test(
    'BP-BLUEPRINT-0444-001 FR-004 NOT_PROVEN (provider browser SDK exception needs a separate accepted contract)',
    () => refusesDurableProviderOperation('integration_browser_sdk', {
      'provider': 'zoom',
      'public_capability': 'unapproved-capability',
    }),
  );
  test(
    'BP-BLUEPRINT-0445-001 FR-005 NOT_PROVEN (portal authorization URL and Bearer branch removal is outside Flutter)',
    () => refusesDurableProviderOperation('google_classroom_sync', {
      'Authorization': 'Bearer token-canary',
      'courses': <String>[],
    }),
  );
  test(
    'BP-BLUEPRINT-0445-001 FR-006 NOT_PROVEN (authoritative release denial and undiscoverability require server proof)',
    () => refusesDurableProviderOperation('integration_enable', {
      'provider': 'microsoft-teams',
      'enabled': true,
    }),
  );
  test(
    'BP-BLUEPRINT-0445-001 FR-007 NOT_PROVEN (canonical INV-SEC-023 wording and review cannot be proved by native containment)',
    () => refusesDurableProviderOperation('integration_oauth_exchange', {
      'code': 'unapproved-exchange',
    }),
  );
  test(
    'BP-BLUEPRINT-0446-001 FR-008 NOT_PROVEN (server reservation quarantine scan and usable-only attachment lifecycle require backend proof)',
    () => refusesDurableProviderOperation('file_promote', {
      'file_id': 'quarantined-file',
      'lifecycle_state': 'USABLE',
    }),
  );
  test(
    'BP-BLUEPRINT-0446-001 FR-009 NOT_PROVEN (immutable-byte promotion and API-FILE-002 closure require server and provider evidence)',
    () => refusesDurableProviderOperation('file_resumable_transfer', {
      'reservation': 'overwritten-reservation',
      'offset': 1024,
    }),
  );
  test(
    'BP-BLUEPRINT-0446-001 FR-010 NOT_PROVEN (current download authority and residual read-capability lifetime require backend proof)',
    () => refusesDurableProviderOperation('file_download_authorize', {
      'file_id': 'revoked-file',
      'url': 'https://example.invalid/private?token=expired-canary',
    }),
  );
  test(
    'BP-BLUEPRINT-0447-001 FR-011 NOT_PROVEN (Edge release registration caller set and tenant effect gates require backend proof)',
    () => refusesDurableProviderOperation('edge_function_invoke', {
      'function': 'store-integration-credentials',
      'tenant_id': 'tenant-a',
    }),
  );
}
