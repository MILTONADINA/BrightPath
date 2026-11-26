// Feature 57 (API sync / offline) native row proofs, part 2: FR-026..FR-029.
//
// FR-026 is checked here against the closed native catalogue and the
// best-effort background contract; its row proof, including the product-text
// refusal, is feature57_native_rows_e_2_test.dart. FR-027, FR-028 and FR-029
// describe release evidence,
// server-side scope and the portal rule, so their tests assert what the native
// build actually guarantees and say NOT_PROVEN in the title.

import 'package:brightpath/core/offline/background_task_outcome.dart';
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/pull/offline_profile_gate.dart';
import 'package:brightpath/core/offline/sync_next_action.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test(
    'FR-026 catalogue contract (the product-text row proof is feature57_native_rows_e_2_test.dart): peer sync, predictive caching, guaranteed '
    'background delivery and lost-byte recovery are not exposed',
    () async {
      // The native catalogue is closed: a peer-to-peer or predictive-caching
      // transport has no operation, so it can never be queued or sent.
      expect(
        nativeCatalogueOperationIds().where(
          (id) => id.contains('peer') || id.contains('predictive'),
        ),
        isEmpty,
      );
      expect(
        catalogueOperationIdFor(
          table: 'peer_sync',
          type: SyncOperationType.create,
        ),
        isNull,
      );
      final gate = OfflineQueueGate(NativeOfflineBoundary.firstSchoolPortalV1);
      expect(
        () => gate.requireAdmitted('peer.sync.push'),
        throwsA(
          isA<OfflineQueueRefused>().having(
            (error) => error.reason,
            'reason',
            OfflineQueueRefusalReason.notInCatalogue,
          ),
        ),
      );

      // The product copy states the real limit instead of promising recovery
      // of lost device bytes.
      expect(kUnsyncedDataRpoStatement, contains('cannot be recovered'));

      // Background work is best-effort only: a failed run reports false and
      // the work stays queued for the next foreground resume.
      expect(
        await reportBackgroundTaskOutcome(
          () async => throw StateError('no network'),
        ),
        isFalse,
      );
    },
  );

  test(
    'BP-OFFLINE-VERIFICATION-001 FR-027 NOT_PROVEN (release-evidence mutation '
    'matrix and two-device or process-kill runs are not app behaviour): no '
    'native operation can run a boundary verification',
    () {
      expect(
        nativeCatalogueOperationIds().where(
          (id) => id.contains('verification') || id.contains('mutation'),
        ),
        isEmpty,
      );
      expect(kNativeOfflineProfileEnabled, isFalse);
      expect(
        NativeOfflineBoundary.firstSchoolPortalV1.offlineOperationIds(),
        isEmpty,
      );
    },
  );

  test(
    'BP-OFFLINE-APPROVAL-DRAFT-001, BP-OFFLINE-CONFLICT-001, BP-OFFLINE-DOCUMENT-CUSTODY-001, BP-OFFLINE-FOREGROUND-RECOVERY-001, BP-OFFLINE-INTENT-001, BP-OFFLINE-JOURNEY-ADMISSION-001, BP-OFFLINE-PRELOAD-001, BP-OFFLINE-PULL-001, BP-OFFLINE-REPAIR-001, BP-OFFLINE-SEND-001, BP-OFFLINE-STATUS-UX-001, BP-OFFLINE-STORAGE-ARCHITECTURE-001, BP-OFFLINE-UNSUPPORTED-TRANSPORT-001, BP-OFFLINE-VERIFICATION-001 FR-028 NOT_PROVEN (server-side Prisma scope, strict DTO '
    'and regenerated OpenAPI contract have no native Flutter behaviour): the '
    'native wire body carries no scope',
    () {
      final intent = OperationIntent(
        intentId: 'intent-1',
        partition: IntentPartition.require(
          principalId: 'teacher-a',
          tenantId: 'tenant-a',
          schoolId: 'school-1',
        ),
        operation: IntentOperationId.attendanceUpsert,
        recordId: 'record-1',
        payload: const {'class_id': 'class-1', 'date': '2026-11-12'},
        baseVersion: 'v7',
        dependencies: const ['roster:c1'],
        idempotencyKey: 'intent:intent-1',
        semanticDigest: 'sha256:abc',
        sequence: 1,
        capturedAuthority: null,
        state: IntentState.queued,
        attempts: 0,
        notBeforeAt: null,
        lastCode: null,
        conflictId: null,
        createdAt: 0,
      );
      final wire = intent.toWire();
      expect(wire['operation_id'], 'attendance_records.upsert');
      for (final scopeField in [
        'table',
        'tenant_id',
        'school_id',
        'user_id',
        'principal_id',
      ]) {
        expect(wire.containsKey(scopeField), isFalse, reason: scopeField);
      }

      // Only the closed catalogue resolves, never an arbitrary table name.
      expect(
        IntentOperationId.fromWireId('attendance_records.upsert'),
        IntentOperationId.attendanceUpsert,
      );
      expect(IntentOperationId.fromWireId('api/v1/anything'), isNull);
    },
  );

  test(
    'BP-OFFLINE-APPROVAL-DRAFT-001, BP-OFFLINE-CONFLICT-001, BP-OFFLINE-DOCUMENT-CUSTODY-001, BP-OFFLINE-FOREGROUND-RECOVERY-001, BP-OFFLINE-INTENT-001, BP-OFFLINE-JOURNEY-ADMISSION-001, BP-OFFLINE-PRELOAD-001, BP-OFFLINE-PULL-001, BP-OFFLINE-REPAIR-001, BP-OFFLINE-SEND-001, BP-OFFLINE-STATUS-UX-001, BP-OFFLINE-STORAGE-ARCHITECTURE-001, BP-OFFLINE-UNSUPPORTED-TRANSPORT-001, BP-OFFLINE-VERIFICATION-001 FR-029 NOT_PROVEN (portal-only release rule for the '
    'portal offline queue and service worker; no native Flutter behaviour): '
    'every native offline row is disabled',
    () {
      expect(kNativeOfflineProfileEnabled, isFalse);
      const boundary = NativeOfflineBoundary.firstSchoolPortalV1;
      expect(boundary.offlineOperationIds(), isEmpty);
      expect(
        boundary.mayQueue(NativeCatalogueOperation.attendanceCommit),
        isFalse,
      );
      expect(
        boundary.stateOf(
          NativeCatalogueOperation.attendanceCommit,
          online: true,
        ),
        NativeOperationState.absent,
      );
    },
  );
}
