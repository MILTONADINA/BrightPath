// Feature 31 configured-session commit as a durable native offline intent
// (CLAUDE.md rule 6; NATIVE_APP_ARCHITECTURE §6/§7; NATIVE-NET-AC-003): only
// the generated commit body becomes an allowlisted Drift record, the release
// profile admits nothing by default, and an unconfirmed send is held as an
// explicit indeterminate intent rather than saved, dropped or blindly resent.
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/configured_commit_enqueue.dart';
import 'package:brightpath/core/offline/configured_commit_replay.dart';
import 'package:brightpath/core/offline/native_offline_admission.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/sync_attendance_commit.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:brightpath/core/offline/sync_replay_failure.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';

const _tenant = '11111111-1111-4111-8111-111111111111';
const _teacher = '44444444-4444-4444-8444-444444444444';
const _org = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const _policy = '55555555-5555-4555-8555-555555555555';
const _session = '77777777-7777-4777-8777-777777777777';
const _intent = '66666666-6666-4666-8666-666666666666';
const _a = '88888888-8888-4888-8888-888888888888';

final _now = DateTime.utc(2026, 11, 22, 9);
const _id = NativeCatalogueOperation.attendanceConfiguredCommit;

SyncOperation _op() => attendanceConfiguredCommitOperation(
      sessionId: _session,
      intentId: _intent,
      baseRosterVersion: 3,
      policyVersionId: _policy,
      marks: const {_a: 'PRESENT'},
      tenantId: _tenant,
      userId: _teacher,
    ).copyWith(organizationId: _org);

void main() {
  late AppDatabase db;
  late FakeSecureStorage storage;

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    storage = FakeSecureStorage();
  });
  tearDown(() => db.close());

  SyncQueueManager queue({bool admitAll = false}) => SyncQueueManager(
        persistence: SyncQueueDriftStore(
          database: db,
          legacyStorage: storage,
          mayReplay: admitAll ? (_) => true : null,
          clock: () => _now,
        ),
        lock: SyncQueueLock(database: db),
      );

  test('the commit body is an allowlisted record of its own catalogue entry',
      () {
    final record = OfflineOperationRecordBuilder.fromSyncOperation(
      _op(),
      updatedAt: _now,
    );
    expect(record.catalogueOperationId, _id);
    expect(record.table, attendanceConfiguredCommitTable);
    expect(record.fields.keys.toSet(), {
      'session_id',
      'intent_id',
      'base_roster_version',
      'policy_version_id',
      'marks',
    });

    Matcher refused() => throwsA(isA<OfflineRecordNotAllowlisted>());
    final mutations = <void Function(SyncOperation)>[
      (op) => op.data['Idempotency-Key'] = 'k',
      (op) => op.data['marks'] = [
            {'learner_id': _a, 'status': 'present'},
          ],
      (op) => op.data['marks'] = [
            {'learner_id': _a, 'status': 'LATE'},
          ],
      (op) => op.data['marks'] = <Object?>[],
      (op) => op.data.remove('policy_version_id'),
    ];
    for (final mutate in mutations) {
      final op = _op();
      mutate(op);
      expect(
        () => OfflineOperationRecordBuilder.fromSyncOperation(
          op,
          updatedAt: _now,
        ),
        refused(),
      );
    }
  });

  test('allowed mark statuses are exactly the generated enum wire values', () {
    expect(
      {for (final s in CommitMarkDtoStatusEnum.values) s.name},
      {'PRESENT', 'ABSENT', 'EXCUSED'},
    );
  });

  test('deny-by-default: no shipped profile admits the offline commit',
      () async {
    final q = queue();
    await q.init();
    final gate = OfflineQueueGate(NativeOfflineBoundary.firstSchoolPortalV1);
    await expectLater(
      queueConfiguredCommitOffline(gate: gate, queue: q, operation: _op()),
      throwsA(
        isA<OfflineQueueRefused>().having(
          (e) => e.reason,
          'reason',
          OfflineQueueRefusalReason.notAdmitted,
        ),
      ),
    );
    expect(q.all, isEmpty);
    expect(await db.offlineOperationRecordsDao.allRecords(), isEmpty);
    expect(NativeOfflineBoundary.firstSchoolPortalV1.mayQueue(_id), isFalse);
  });

  test('only a configured commit may use the configured enqueue path',
      () async {
    final q = queue(admitAll: true);
    await q.init();
    final gate = OfflineQueueGate(admitOnly(_id));
    final other = _op().copyWith(table: 'attendance_records');
    await expectLater(
      queueConfiguredCommitOffline(gate: gate, queue: q, operation: other),
      throwsA(isA<OfflineQueueRefused>()),
    );
    expect(q.all, isEmpty);
  });

  test('an admitted intent is durable in Drift and held when admission ends',
      () async {
    final q = queue(admitAll: true);
    await q.init();
    await queueConfiguredCommitOffline(
      gate: OfflineQueueGate(admitOnly(_id)),
      queue: q,
      operation: _op(),
    );
    final row = (await db.offlineOperationRecordsDao.allRecords()).single;
    expect(row.intentId, _intent);
    expect(row.catalogueOperationId, _id);
    expect(row.state, 'queued');
    expect(row.organizationId, _org);
    expect(row.payloadFields, isNot(contains('Authorization')));

    final restarted = queue();
    await restarted.init();
    final held = restarted.all.single;
    expect(held.id, _intent);
    expect(held.status, SyncStatus.failed);
    expect(held.lastError, offlineRecordHeldMessage);
  });

  test('an unconfirmed send is an explicit indeterminate intent', () async {
    final q = queue(admitAll: true);
    await q.init();
    await q.enqueue(_op());
    await handleSyncReplayError(q, _op(), const ConfiguredCommitUnconfirmed());

    final op = q.all.single;
    expect(op.id, _intent);
    expect(op.status, SyncStatus.failed);
    final item = attentionItemFor(op, maxRetries: SyncQueueManager.maxRetries);
    expect(item.reason, AttentionReason.indeterminate);
    expect(item.nextAction, AttentionNextAction.waitForReconciliation);
    expect(item.savedOnServer, isFalse);
    final row = (await db.offlineOperationRecordsDao.allRecords()).single;
    expect(row.state, 'attention');
    expect(row.lastError, attentionMarkerIndeterminate);
  });

  test('another commit won the session: the intent is kept as a conflict',
      () async {
    final q = queue(admitAll: true);
    await q.init();
    await q.enqueue(_op());
    final port = _OtherIntentCommitted();
    Object? error;
    try {
      await replayConfiguredCommit(port, _op());
    } on Object catch (e) {
      error = e;
    }
    await handleSyncReplayError(q, _op(), error!);
    expect(q.all.single.status, SyncStatus.conflicted);
    expect(q.all.single.data['marks'], [
      {'learner_id': _a, 'status': 'PRESENT'},
    ]);
    expect(
      (await db.offlineOperationRecordsDao.allRecords()).single.state,
      'conflict',
    );
  });
}

class _OtherIntentCommitted implements ConfiguredCommitPort {
  @override
  Future<void> commit(String sessionId, CommitConfiguredSessionDto c) =>
      throw StateError('must not send');

  @override
  Future<CommittedSessionViewDto?> readCommitted(String sessionId) async =>
      standardSerializers.deserializeWith(CommittedSessionViewDto.serializer, {
        'pagination': 'LIVE_KEYSET',
        'commit_id': '33333333-3333-4333-8333-333333333333',
        'session_id': _session,
        'intent_id': '22222222-2222-4222-8222-222222222222',
        'effect_id': 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        'base_roster_version': 3,
        'policy_version_id': _policy,
        'entry_count': 1,
        'status': 'committed',
        'committed_at': '2026-11-22T08:00:00.000Z',
        'committed_by': {
          'person_id': 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          'display_name': 'Amina Otieno',
        },
        'marks': {
          'pagination': 'LIVE_KEYSET',
          'paging_mode': 'LIVE_KEYSET',
          'data': <Object?>[],
          'meta': {'limit': 1, 'hasMore': false, 'nextCursor': null},
        },
      });
}
