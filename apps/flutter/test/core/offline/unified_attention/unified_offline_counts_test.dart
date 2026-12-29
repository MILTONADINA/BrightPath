// Feature 57 FR-024/FR-025 (BP-OFFLINE-STATUS-UX-001), feature 27 US-27.4:
// the Offline section's counts cover every durable mutation store, for the
// signed-in principal, tenant and school only, and never claim zero for a
// store that could not be read.

import 'package:brightpath/core/database/daos/offline_operation_records_dao.dart';
import 'package:brightpath/core/offline/offline_operation_record.dart';
import 'package:brightpath/core/offline/offline_operation_record_rows.dart';
import 'package:brightpath/core/offline/sync_attention_state.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/typed_operation_record.dart';
import 'package:brightpath/core/offline/unified_attention/unified_offline_counts.dart';
import 'package:brightpath/features/offline/presentation/screens/offline_section_entries.dart';
import 'package:drift/drift.dart';
import 'package:flutter_test/flutter_test.dart';

import 'unified_work_fixtures.dart';

const _attendance = 'attendance.capture.commit';
const _grades = 'grade.entry.record';
const _rounds = 'security.round.record';

/// `queued/attention` per operation id, so a failure prints the whole picture.
Map<String, String> _shape(Map<String, OfflineOperationCounts> counts) => {
      for (final entry in counts.entries)
        entry.key: '${entry.value.queued}/${entry.value.attention}',
    };

UnifiedOfflineCounts _unified(Map<String, OfflineOperationCounts> counts) {
  expect(counts, isA<UnifiedOfflineCounts>());
  return counts as UnifiedOfflineCounts;
}

void main() {
  late WorkStores stores;

  setUp(() => stores = WorkStores());
  tearDown(() => stores.db.close());

  group('AC1 one count per logical operation across the three stores', () {
    test('a waiting row in each store is counted under its operation',
        () async {
      await stores.record('r-1');
      await stores.intent('i-1');
      await stores.outbox('o-1');

      expect(_shape(await stores.counts()), {
        _attendance: '2/0',
        _grades: '1/0',
      });
    });

    test('one intent id held by three stores is counted once', () async {
      await stores.record('same');
      await stores.intent('same', operation: 'attendance_records.upsert');
      await stores.outbox('same');

      expect(_shape(await stores.counts()), {_attendance: '1/0'});
    });

    test('when two stores disagree the strongest state wins', () async {
      await stores.record('same');
      await stores.intent(
        'same',
        operation: 'attendance_records.upsert',
        state: 'conflicted',
      );

      expect(_shape(await stores.counts()), {_attendance: '0/1'});
    });

    test('a weaker row read later does not hide the stronger one', () async {
      await stores.record('same', state: 'conflict');
      await stores.outbox('same');

      expect(_shape(await stores.counts()), {_attendance: '0/1'});
    });

    test('a catalogue operation is kept over an id that has none', () async {
      await stores.intent('same', operation: 'students.delete');
      await stores.outbox('same');

      expect(_shape(await stores.counts()), {_attendance: '1/0'});
    });

    test('wire ids map to catalogue ids and a delete is never dropped',
        () async {
      await stores.intent('round', operation: 'security_rounds.upsert');
      await stores.intent('removal', operation: 'students.delete');

      expect(_shape(await stores.counts()), {
        _rounds: '1/0',
        'students.delete': '1/0',
      });
    });
  });

  group('AC2 conflicted, rejected, unknown and locked rows need attention', () {
    test('operation records', () async {
      await stores.record('conflict', state: 'conflict');
      await stores.record('failed', state: 'attention');
      await stores.record('unknown', state: 'indeterminate');
      await stores.record('held', state: 'quarantine');
      await stores.record('committed', state: 'syncing', acknowledged: true);
      await stores.record('sending', state: 'syncing');

      final counts = _unified(await stores.counts());

      expect(_shape(counts), {_attendance: '1/4'});
      expect(counts.statesOf(_attendance), {
        OfflineWorkState.needsAttention: 2,
        OfflineWorkState.unknownOutcome: 1,
        OfflineWorkState.locked: 1,
        OfflineWorkState.waiting: 1,
      });
    });

    test('a record the queue cannot restore is locked', () async {
      await stores.record('broken');
      await stores.db.customStatement(
        "UPDATE offline_operation_records SET payload_fields = 'not json'",
      );

      final counts = _unified(await stores.counts());

      expect(counts.statesOf(_attendance), {OfflineWorkState.locked: 1});
    });

    test('typed intents', () async {
      for (final state in const [
        'rejected',
        'conflicted',
        'unauthorized',
        'unsupportedVersion',
        'changedAuthority',
        'indeterminate',
        'a-state-from-a-newer-app',
        'committed',
        'pending',
      ]) {
        await stores.intent(state, state: state);
      }
      await stores.intent('unopenable', sealed: 'not sealed for this scope');

      final counts = _unified(await stores.counts());

      expect(_shape(counts), {_grades: '1/8'});
      expect(counts.statesOf(_grades), {
        OfflineWorkState.needsAttention: 5,
        OfflineWorkState.unknownOutcome: 2,
        OfflineWorkState.locked: 1,
        OfflineWorkState.waiting: 1,
      });
    });

    test('typed outbox', () async {
      await stores.outbox('conflict', state: OutboxState.conflict);
      await stores.outbox('unknown', state: OutboxState.indeterminate);
      await stores.outbox('locked', state: OutboxState.locked);
      await stores.outbox('done', state: OutboxState.done);
      await stores.outbox('sending', state: OutboxState.sending);
      await stores.outbox('corrupt');
      await stores.db.customStatement(
        "UPDATE operation_outbox SET idempotency_key = 'unbound' "
        "WHERE intent_id = 'corrupt'",
      );

      final counts = _unified(await stores.counts());

      expect(_shape(counts), {_attendance: '1/4'});
      expect(counts.statesOf(_attendance), {
        OfflineWorkState.needsAttention: 1,
        OfflineWorkState.unknownOutcome: 1,
        OfflineWorkState.locked: 2,
        OfflineWorkState.waiting: 1,
      });
    });
  });

  group('a stored error means attention in the section as on the screen', () {
    test('every record status, with and without an error, agrees', () async {
      final disagreements = <String>[];
      for (final status in SyncStatus.values) {
        for (final error in const [null, 'server said no']) {
          final one = WorkStores();
          await one.record(
            'r',
            state: offlineRecordStateColumn(recordStateOf(status)),
            acknowledged: status == SyncStatus.committed,
            lastError: error,
          );
          final counts = await one.counts();
          await one.db.close();

          final screen = needsAttention(
            SyncOperation(
              id: 'r',
              type: SyncOperationType.create,
              table: 'attendance_records',
              entityId: 'e',
              data: const {},
              tenantId: 'tenant-1',
              status: status,
              lastError: error,
              timestamp: 1,
            ),
          );
          final section = (counts[_attendance]?.attention ?? 0) > 0;
          if (screen != section) disagreements.add('${status.name} $error');
        }
      }
      expect(disagreements, isEmpty);
    });

    test('a typed intent needs a person only once its retries are used up',
        () async {
      await stores.intent(
        'exhausted',
        state: 'pending',
        lastCode: 'SYNC.RETRY.EXHAUSTED',
      );
      // Deferrals the dispatcher retries by itself.
      await stores.intent(
        'queue-full',
        state: 'pending',
        lastCode: 'SYNC.QUEUE.FULL',
      );
      await stores.intent('blocked', lastCode: 'SYNC.DEPENDENCY.BLOCKED');

      expect(_shape(await stores.counts()), {_grades: '2/1'});
    });

    test('a pending outbox row with an error too, not one in flight', () async {
      await stores.outbox('returned', lastError: 'HTTP 401');
      await stores.outbox(
        'again',
        state: OutboxState.sending,
        lastError: 'HTTP 401',
      );

      expect(_shape(await stores.counts()), {_attendance: '1/1'});
    });
  });

  group('AC3 another principal, tenant or school never appears', () {
    final seeders = <String, Future<void> Function(String, Scope)>{
      'operation records': (id, scope) => stores.record(id, scope: scope),
      'typed intents': (id, scope) => stores.intent(
            id,
            operation: 'attendance_records.upsert',
            scope: scope,
          ),
      'typed outbox': (id, scope) => stores.outbox(id, scope: scope),
    };

    for (final store in seeders.entries) {
      for (final foreign in foreignScopes.entries) {
        test('${store.key}: a row of another ${foreign.key} is not counted',
            () async {
          await store.value('own', mine);
          await store.value('foreign', foreign.value);

          expect(_shape(await stores.counts()), {_attendance: '1/0'});
        });
      }
    }

    test('an unknown school reads nothing and claims nothing', () async {
      await stores.record('r-1');

      final counts = _unified(
        await stores.counts(scope: const Scope(school: '')),
      );

      expect(counts, isEmpty);
      expect(counts.scopeUnknown, isTrue);
      expect(counts.incomplete, isTrue);
    });
  });

  group('AC4 an unreadable store is never zero', () {
    test('a table that does not exist is empty, and is not created', () async {
      await stores.record('r-1');
      await stores.db.customStatement('DROP TABLE offline_intents');

      final counts = _unified(await stores.counts());

      expect(counts.unreadable, isEmpty);
      expect(counts.incomplete, isFalse);
      expect(_shape(counts), {_attendance: '1/0'});
      final outbox = await stores.db
          .customSelect(
            "SELECT 1 FROM sqlite_master WHERE name = 'operation_outbox'",
          )
          .get();
      expect(outbox, isEmpty, reason: 'the projection must not create it');
    });

    test('an unreadable outbox is named and the other stores still count',
        () async {
      await stores.record('r-1', state: 'conflict');
      await stores.db.customStatement(
        'CREATE TABLE operation_outbox (unexpected TEXT)',
      );

      final counts = _unified(await stores.counts());

      expect(counts.unreadable, {OfflineWorkStore.typedOutbox});
      expect(counts.incomplete, isTrue);
      expect(_shape(counts), {_attendance: '0/1'});
    });

    test('unreadable registered tables are named', () async {
      await stores.record('r-1');
      await stores.intent('i-1');
      await stores.db.customStatement(
        'ALTER TABLE offline_intents RENAME COLUMN state TO moved',
      );
      await stores.db.customStatement(
        'ALTER TABLE offline_operation_records RENAME COLUMN state TO moved',
      );

      final counts = _unified(await stores.counts());

      expect(counts.unreadable, {
        OfflineWorkStore.operationRecords,
        OfflineWorkStore.typedIntents,
      });
    });
  });

  group('the projection is read-only and live', () {
    test('no row is sent, moved, deleted or rewritten', () async {
      await stores.record('r-1', state: 'conflict');
      await stores.intent('i-1', state: 'indeterminate');
      await stores.outbox('o-1', state: OutboxState.locked);
      Future<List<Object>> dump() async => [
            for (final table in const [
              'offline_operation_records',
              'offline_intents',
              'operation_outbox',
            ])
              [
                for (final row in await stores.db
                    .customSelect('SELECT * FROM $table')
                    .get())
                  row.data,
              ],
          ];
      final before = await dump();

      await stores.counts();

      expect(await dump(), before);
    });

    test('a change to a registered table or a notified outbox re-reads',
        () async {
      final container = stores.container();
      addTearDown(container.dispose);
      final seen = <Map<String, String>>[];
      final subscription = container.listen(
        offlineOperationCountsProvider,
        (_, next) {
          final value = next.value;
          if (value != null) seen.add(_shape(value));
        },
      );
      addTearDown(subscription.close);
      await container.read(offlineOperationCountsProvider.future);

      // A drift insert notifies the registered table by itself.
      await stores.intent('i-1');
      await until(() => seen.isNotEmpty && seen.last.containsKey(_grades));
      expect(seen.last, {_grades: '1/0'});

      // The outbox is written with plain SQL, so its writer has to notify.
      await stores.outbox('o-1');
      stores.db.notifyUpdates({const TableUpdate('operation_outbox')});
      await until(() => seen.last.containsKey(_attendance));
      expect(seen.last, {_grades: '1/0', _attendance: '1/0'});
    });
  });
}
