import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/offline/legacy_replay_gate.dart';
import 'package:brightpath/offline/offline_copy.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/sync_service_test_helpers.dart';

void main() {
  group('FR-003 legacy generic table replay is locked, never dropped', () {
    test('FR-003 a generic table write is not sent when no profile enables it',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([makeOp(id: 'op-1', table: 'grades')]);
      final service = SyncService(api: api, queue: queue);

      final processed = await service.processQueue();

      expect(processed, 0);
      expect(api.calls.where((c) => c.contains('/sync/record/')), isEmpty);
      final kept = queue.all.single;
      expect(kept.status, SyncStatus.failed); // locked: visible with recovery
      expect(kept.lastError, startsWith(kLegacyReplayLockedPrefix));
      expect(kept.data, {'id': 'entity-op-1', 'key': 'value'});
    });

    test('FR-003 update and delete generic writes are locked the same way',
        () async {
      final api = RecordingApiClient();
      final queue = await makeQueue([
        makeOp(id: 'u', type: SyncOperationType.update, table: 'attendance'),
        makeOp(id: 'd', type: SyncOperationType.delete, table: 'grades'),
      ]);
      await SyncService(api: api, queue: queue).processQueue();
      expect(api.calls, isEmpty);
      expect(queue.all.map((o) => o.status).toSet(), {SyncStatus.failed});
    });

    test('FR-003 only an explicitly enabled legacy operation may replay',
        () async {
      final op = makeOp(id: 'op-1', table: 'grades');
      expect(legacyOperationId(op), 'legacy.sync.record.create.grades');
      expect(isLockedLegacyOperation(op, const {}), isTrue);
      expect(
        isLockedLegacyOperation(op, const {'legacy.sync.record.create.grades'}),
        isFalse,
      );
      final api = RecordingApiClient();
      final queue = await makeQueue([op]);
      await SyncService(
        api: api,
        queue: queue,
        enabledLegacyOperations: const {'legacy.sync.record.create.grades'},
      ).processQueue();
      expect(api.calls, contains('POST /sync/record/grades'));
    });

    test(
        'FR-003 a clinic-visit create has no typed endpoint: it is locked like '
        'any generic write', () {
      final op = makeOp(id: 'c', table: 'clinic_visits');
      expect(isLockedLegacyOperation(op, const {}), isTrue);
    });
  });
}
