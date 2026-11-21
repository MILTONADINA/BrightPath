import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/intent/intent_catalogue.dart';
import 'package:brightpath/core/offline/intent/intent_release_gate.dart';
import 'package:brightpath/core/offline/pull/drift_pull_stores.dart';
import 'package:brightpath/core/offline/pull/offline_profile_gate.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_page.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_sync.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../features/timetable/current_view_fakes.dart';

const _partition = PullPartition(
  principalId: 'teacher',
  tenantId: 'tenant',
  schoolId: 'school',
  datasetId: 'students',
  schemaVersion: 1,
  profile: 'teacher',
);

void main() {
  late AppDatabase db;
  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  test(
    'BP-OFFLINE-FOREGROUND-RECOVERY-001 FR-015 NOT_PROVEN (requires physical low-end device process kill with battery or data saver)',
    () {
      expect(kNativeOfflineProfileEnabled, isFalse);
      const gate = IntentReleaseGate.disabled();
      expect(gate.anyAdmitted, isFalse);
      for (final operation in IntentOperationId.values) {
        expect(gate.admits(operation), isFalse);
      }
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-016 NOT_PROVEN (no approved native pull projection sink: the production DenyingPullPageSink admits no table, so no page applies and no checkpoint advances)',
    () async {
      final checkpoints = DriftPullCheckpointStore(db);
      await checkpoints.advance(_partition, 'old.signed.cursor');
      var requests = 0;
      final client = OfflinePullClient(
        post: (path, {data}) async {
          requests++;
          throw StateError('a denied projection must not reach HTTP');
        },
        fence: PartitionFence()..activate(_partition),
        checkpoints: checkpoints,
        descriptors: DriftDatasetDescriptorStore(db),
        transactions: DriftTransactionRunner(db),
        sink: const DenyingPullPageSink(),
        profileEnabled: true,
      );
      expect(
        await client.pullOnce(_partition, ['students']),
        PullOutcome.refused,
      );
      expect(requests, 0);
      expect(
        (await DriftPullCheckpointStore(db).read(_partition))!.cursor,
        'old.signed.cursor',
      );
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-017 NOT_PROVEN (no approved native tombstone sink: a crash mid-tombstone page and its replay cannot be driven)',
    () async {
      final checkpoints = DriftPullCheckpointStore(db);
      await checkpoints.advance(_partition, 'before-tombstones');
      // Exercise the production SQLite transaction and durable checkpoint,
      // not the in-memory transaction fake used by the older pull tests.
      await expectLater(
        DriftTransactionRunner(db).run<void>(() async {
          await checkpoints.advance(_partition, 'uncommitted');
          throw StateError('interrupted local transaction');
        }),
        throwsStateError,
      );
      expect(
        (await DriftPullCheckpointStore(db).read(_partition))!.cursor,
        'before-tombstones',
      );
      expect(const DenyingPullPageSink().supportedTables, isEmpty);
      await expectLater(
        () => const DenyingPullPageSink()
            .tombstone(_partition.key, 'students', ['a']),
        throwsUnsupportedError,
      );
    },
  );

  test(
      'BP-OFFLINE-PULL-001 FR-018 NOT_PROVEN (the observation time is asserted on the feed model only; the freshness header that displays it is not pumped): timetable observation survives offline reads; revocation and expiry purge',
      () async {
    final now = DateTime.now().toUtc();
    const scope = 'teacher:school:teacher';
    Future<TimetableFeed> sync(CurrentViewApi api, DateTime instant) =>
        syncCurrentTimetable(
          api: api,
          dao: db.timetableDao,
          tenantId: 'tenant',
          feedScope: scope,
          scope: 'mine',
          now: instant,
          isCurrent: () => true,
        );
    Future<TimetableFeed> cached() =>
        readCachedTimetable(db.timetableDao, 'tenant', feedScope: scope);

    await sync(
      CurrentViewApi([
        currentViewBody(
          observedAt: now.toIso8601String(),
          custodyMinutes: 60,
        ),
      ]),
      now,
    );
    final copy = await cached();
    expect(copy.rows, hasLength(1));
    expect(copy.observedAt, now);
    expect(copy.custodyBoundary, const Duration(minutes: 60));
    final offline = await sync(CurrentViewApi([currentViewOffline()]), now);
    expect(offline.isFromCache, isTrue);
    expect(offline.observedAt, now);
    expect(offline.status, isNot(TimetableFeedStatus.locked));
    final locked = await sync(
      CurrentViewApi([
        currentViewError(403, 'TIMETABLE.CAPABILITY_DENIED'),
      ]),
      now,
    );
    expect(locked.status, TimetableFeedStatus.locked);
    expect(locked.mayShowSchedule, isFalse);
    expect((await cached()).rows, isEmpty);

    await sync(
      CurrentViewApi([
        currentViewBody(
          observedAt: now.toIso8601String(),
          custodyMinutes: 60,
        ),
      ]),
      now,
    );
    final expired = await sync(
      CurrentViewApi([currentViewOffline()]),
      now.add(const Duration(hours: 2)),
    );
    expect(expired.status, TimetableFeedStatus.expired);
    expect(expired.mayShowSchedule, isFalse);
    expect((await cached()).rows, isEmpty);
  });

  test(
    'BP-OFFLINE-PULL-001 FR-019 NOT_PROVEN (physical device-loss RPO is unmeasured and server cursor denial is backend authority)',
    () async {
      expect(IntentOperationId.fromWireId('POST /sync/grades'), isNull);
      expect(IntentOperationId.fromWireId('arbitrary_table.upsert'), isNull);
      const foreign = PullPartition(
        principalId: 'teacher',
        tenantId: 'foreign',
        schoolId: 'school',
        datasetId: 'students',
        schemaVersion: 1,
        profile: 'teacher',
      );
      final checkpoints = DriftPullCheckpointStore(db);
      await checkpoints.advance(_partition, 'private.cursor');
      expect(await checkpoints.read(foreign), isNull);
      expect(foreign.key, isNot(_partition.key));
    },
  );

  test(
    'BP-OFFLINE-CONFLICT-001 FR-020 NOT_PROVEN (retired generic conflict strategies remain in native legacy queue)',
    () {
      final operation = SyncOperation(
        id: 'authored',
        type: SyncOperationType.update,
        table: 'grades',
        entityId: 'grade',
        data: {'score': 71},
        tenantId: 'tenant',
      );
      expect(operation.conflictStrategy, ConflictStrategy.manual);
      expect(
        ConflictStrategy.values,
        containsAll([
          ConflictStrategy.lastWriteWins,
          ConflictStrategy.serverWins,
          ConflictStrategy.clientWins,
        ]),
      );
      expect(operation.data, {'score': 71});
    },
  );
}
