// Feature 27 FR-005 custody, feature 57 FR-024/FR-025: the Offline section and
// "Needs attention" say the same about a record. A waiting record the queue
// will not replay by itself is held, in both. A record bound to no school is
// no school's work: neither counts it, and "Needs attention" lists it apart
// (ruled 2026-12-23).

import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_queue_lock.dart';
import 'package:brightpath/features/offline_attention/offline_attention_provider.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/unified_attention/unified_work_fixtures.dart';
import '../../helpers/fake_secure_storage.dart';

const _attendance = 'attendance.capture.commit';

Future<void> _signIn() async {
  final storage = FakeSecureStorage();
  await writeSyncSessionUserFence(storage, mine.principal);
  await writeSyncSessionTenantFence(storage, mine.tenant);
  await writeSyncSessionOrganizationFence(storage, mine.school);
}

/// What "Needs attention" shows, from the real queue over the same database.
/// Call it after reading the section: loading may store what it holds.
Future<OfflineAttentionSnapshot> _snapshot(
  WorkStores stores, {
  bool Function(String)? mayReplay,
}) async {
  final queue = SyncQueueManager(
    persistence: SyncQueueDriftStore(
      database: stores.db,
      legacyStorage: FakeSecureStorage(),
      mayReplay: mayReplay,
    ),
    lock: SyncQueueLock(database: stores.db),
  );
  await queue.init();
  return buildAttentionSnapshot(
    queue.all,
    scopeKnown: true,
    userId: SyncSessionFence.userId,
    tenantId: SyncSessionFence.tenantId,
  );
}

/// The ids listed as the school's work.
Future<Set<String>> _screen(
  WorkStores stores, {
  bool Function(String)? mayReplay,
}) async =>
    (await _snapshot(stores, mayReplay: mayReplay)).operations.keys.toSet();

/// The ids listed apart, as matching no school.
Future<Set<String>> _apart(WorkStores stores) async =>
    {for (final op in (await _snapshot(stores)).unmatched) op.id};

Future<String> _section(WorkStores stores) async {
  final counts = (await stores.counts())[_attendance];
  return '${counts?.queued ?? 0}/${counts?.attention ?? 0}';
}

void main() {
  setUp(_signIn);

  for (final state in ['queued', 'indeterminate']) {
    test('a $state record the release will not replay is held in both',
        () async {
      final stores = WorkStores(replayRule: null);
      addTearDown(stores.db.close);
      await stores.record('r-1', state: state);

      expect(await _section(stores), '0/1');
      expect(await _screen(stores), {'r-1'});
    });
  }

  test('a queued record the release does replay is waiting in both', () async {
    final stores = WorkStores(replayRule: (_) => true);
    addTearDown(stores.db.close);
    await stores.record('r-1');

    expect(await _section(stores), '1/0');
    expect(await _screen(stores, mayReplay: (_) => true), isEmpty);
  });

  test(
      "a record with no school id is no school's work in either, and "
      '"Needs attention" lists it apart', () async {
    final stores = WorkStores(replayRule: null);
    addTearDown(stores.db.close);
    const unbound = Scope(school: '');
    await stores.record('queued', scope: unbound);
    await stores.record('clash', state: 'conflict', scope: unbound);

    expect(await _section(stores), '0/0');
    expect(await _screen(stores), isEmpty);
    expect(await _apart(stores), {'queued', 'clash'});
  });
}
