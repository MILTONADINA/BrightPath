// Feature 28 FR-004 (BP-COUNTRY-PROFILE-EVIDENCE-001), native side.
//
// The row text (features/feature-28-offline-recovery.md FR-004):
//   "The future requirement for an unsupported country or variant MUST remain
//    in the full-scope graph and register with honest, visibly unmet evidence
//    tasks; removing it from a profile never closes, narrows or hides it."
//
// Two halves:
//
// 1. The control-plane half (the requirement stays in the full-scope graph
//    and the register with honest, visibly unmet evidence tasks) is a
//    repository record, not a device behaviour: the graph
//    (docs/product/PRODUCT_DEVELOPMENT_TASKS.json) and the product register
//    (docs/product/PRODUCT_REQUIREMENT_REGISTER.csv) are control-plane files
//    that the backend and catalogue gates read. This Flutter test reads those
//    same files and proves the requirement is still present, still in the
//    FULL_SCOPE_PROPOSAL_UNAPPROVED profile with its PENDING cells (visibly
//    unmet), and still bound to its D1..D5 tasks. Reading them is not
//    asserting on a mock: the files ARE the record the row is about.
//
// 2. The device half (removing it from a profile never closes, narrows or
//    hides it) is proved on the real native code: the closed native operation
//    catalogue, the release boundary and the Drift durable queue. When the
//    active profile admits nothing, every record kind stays listed in the
//    catalogue (never deleted or hidden), every one of them is visibly
//    unavailable (absent online AND offline, a typed unavailable outcome, not
//    a silent disappearance), and a queued record of an unadmitted kind is
//    held in the durable queue instead of being replayed or dropped.
//
// Only the clock is substituted; no mock of the code under test is asserted
// on.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/database/app_database.dart'
    hide FileUploadCheckpoint, SyncOperation;
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/sync_service_test_helpers.dart' show InMemorySyncQueueLock;
import '../helpers/fake_secure_storage.dart';

const _req = 'BP-COUNTRY-PROFILE-EVIDENCE-001';

/// Repository-relative path of the product requirement register.
const _registerPath = '../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv';

/// Repository-relative path of the product development task graph.
const _tasksPath = '../../docs/product/PRODUCT_DEVELOPMENT_TASKS.json';

/// The register row of the requirement, parsed from the real CSV.
Map<String, String> _registerRow() {
  final lines = File(_registerPath)
      .readAsLinesSync()
      .where((line) => line.trim().isNotEmpty)
      .toList();
  final header = _csvLine(lines.first);
  final rows = lines
      .skip(1)
      .map(_csvLine)
      .where((cells) => cells[header.indexOf('requirement_id')] == _req);
  expect(rows, hasLength(1), reason: 'exactly one $_req register row');
  return {
    for (var i = 0; i < header.length; i++) header[i]: rows.single[i],
  };
}

List<String> _csvLine(String line) {
  final cells = <String>[];
  var cell = '';
  var quoted = false;
  for (var i = 0; i < line.length; i++) {
    final ch = line[i];
    if (quoted) {
      if (ch == '"' && i + 1 < line.length && line[i + 1] == '"') {
        cell += '"';
        i += 1;
      } else if (ch == '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch == '"') {
      quoted = true;
    } else if (ch == ',') {
      cells.add(cell);
      cell = '';
    } else {
      cell += ch;
    }
  }
  cells.add(cell);
  return cells;
}

/// The ids of the graph tasks bound to the requirement.
List<String> _boundTaskIds() {
  final tasks = jsonDecode(File(_tasksPath).readAsStringSync())
      as Map<String, Object?>;
  final table = (tasks['tables'] as Map<String, Object?>)['requirements']
      as List<Object?>;
  final requirementIndex =
      table.indexWhere((entry) => (entry as String) == _req);
  expect(requirementIndex, isNot(-1), reason: '$_req is in the requirement table');

  final all = (tasks['tasks'] as List<Object?>)
      .cast<Map<String, Object?>>()
      .where(
        (task) => (task['requirement_ids'] as List<Object?>)
            .contains(requirementIndex),
      )
      .map((task) => task['id'] as String)
      .toList()
    ..sort();
  expect(all, isNotEmpty, reason: 'the requirement is bound to graph tasks');
  return all;
}

AppDatabase _memoryDb() {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  return db;
}

void main() {
  test(
    '$_req FR-004 NOT_PROVEN (the control-plane half reads a snapshot of '
    'one register row; no profile removal is exercised against the graph or '
    'register gates): '
    'the requirement stays in the full-scope proposal register '
    'with visibly unmet evidence cells and bound graph tasks, and the device '
    'never hides or narrows an unadmitted record kind',
    () async {
      // ---- the control-plane record (still open, still visibly unmet) ----
      final row = _registerRow();
      expect(row['record_kind'], 'CONTROL_PREREQUISITE');
      // The full-scope proposal profile, not an approved one: the row is not
      // closed by being narrowed away.
      expect(row['profile_id'], 'FULL_SCOPE_PROPOSAL_UNAPPROVED');
      expect(row['acceptance_ids'], contains('BP-COUNTRY-PROFILE-EVIDENCE-AC-001'));
      expect(row['acceptance_ids'], contains('BP-COUNTRY-PROFILE-EVIDENCE-AC-002'));

      // The unmet evidence is VISIBLE: the register still carries PENDING
      // global-acceptance cells, so the requirement cannot read as satisfied.
      final pending = row.entries
          .where(
            (entry) =>
                entry.key.startsWith('BP_GLOBAL_AC_') &&
                entry.value == 'PENDING',
          )
          .map((entry) => entry.key)
          .toList();
      expect(pending, isNotEmpty, reason: 'unmet evidence cells stay visible');

      // The requirement is still bound to its graph tasks, so removing it
      // from a profile cannot close it silently.
      final taskIds = _boundTaskIds();
      expect(taskIds, isNotEmpty);
      expect(
        taskIds.where((id) => id.contains('OFFLINE-RECOVERY')),
        isNotEmpty,
        reason: 'the offline-recovery tasks stay bound: $taskIds',
      );

      // ---- the device half: nothing is closed, narrowed or hidden ----
      final ids = nativeCatalogueOperationIds();
      expect(ids, isNotEmpty);

      // The active profile admits nothing, and that removes NOTHING from the
      // client's fixed inventory: every record kind is still listed.
      const v1 = NativeOfflineBoundary.firstSchoolPortalV1;
      expect(v1.operations, isEmpty);
      expect(v1.offlineOperationIds(), isEmpty);

      for (final id in ids) {
        // Still listed after the profile narrowed: never deleted or hidden.
        final entry = catalogueEntryFor(id);
        expect(entry, isNotNull, reason: id);
        expect(
          catalogueOperationIdFor(
            table: entry!.table,
            type: entry.type,
            offlineAction: entry.offlineAction,
          ),
          id,
          reason: id,
        );

        // Visibly unmet, not silently closed: absent online AND offline, with
        // no offline status the user could read as "ready".
        expect(v1.mayQueue(id), isFalse, reason: id);
        expect(v1.stateOf(id, online: true), NativeOperationState.absent, reason: id);
        expect(
          v1.stateOf(id, online: false),
          NativeOperationState.absent,
          reason: id,
        );
        expect(v1.entryStatus(id, online: true), isNull, reason: id);
        expect(v1.entryStatus(id, online: false), isNull, reason: id);
      }

      // An operation outside the active profile is refused by the one
      // admission gate, so it is unreachable rather than merely hidden.
      final gate = OfflineQueueGate(v1);
      for (final id in ids) {
        expect(
          () => gate.requireAdmitted(id),
          throwsA(
            isA<OfflineQueueRefused>().having(
              (refusal) => refusal.reason,
              'reason',
              OfflineQueueRefusalReason.notAdmitted,
            ),
          ),
          reason: id,
        );
      }

      // A record of an unadmitted kind that reaches the durable queue is HELD
      // for the user (attention), never replayed and never dropped: the
      // requirement stays visibly unmet on the device too.
      final db = _memoryDb();
      final store = SyncQueueDriftStore(
        database: db,
        legacyStorage: FakeSecureStorage(),
      );
      final queue = SyncQueueManager(
        persistence: store,
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
      await queue.enqueue(
        SyncOperation(
          id: 'intent-1',
          type: SyncOperationType.create,
          table: 'file_uploads',
          entityId: 'entity-1',
          tenantId: 'tenant-a',
          userId: 'user-a',
          organizationId: 'org-a',
          data: const {'filePath': '/tmp/photo.jpg'},
        ),
      );

      final rows = await db
          .customSelect('SELECT * FROM offline_operation_records')
          .get();
      expect(rows, hasLength(1));
      final stored = rows.single.data;
      // The record is durable (kept, not dropped) and carries the catalogue
      // operation, so the user can see and act on the unmet operation.
      expect(
        stored['catalogue_operation_id'],
        NativeCatalogueOperation.fileUploadTransfer,
      );
      expect(stored['intent_id'], 'intent-1');
      expect(stored['owner_principal'], 'user-a');
      expect(stored['tenant_id'], 'tenant-a');
      expect(stored['organization_id'], 'org-a');

      // On the next load the record is HELD for the user (attention), never
      // replayed and never dropped: the requirement stays visibly unmet on
      // the device too.
      final reloaded = SyncQueueManager(
        persistence: SyncQueueDriftStore(
          database: db,
          legacyStorage: FakeSecureStorage(),
        ),
        lock: InMemorySyncQueueLock(),
      );
      await reloaded.init();
      expect(reloaded.pending, isEmpty);
      expect(reloaded.failed, hasLength(1));
      final held = reloaded.failed.single;
      expect(held.id, 'intent-1');
      expect(held.lastError, isNotNull);
      expect(held.lastError!, contains('Not available offline'));
    },
  );
}
