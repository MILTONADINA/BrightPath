// Feature 57 FR-001 (BP-OFFLINE-PRELOAD-001), device half: a preload names
// one admitted dataset and version within the declared limits (rows, bytes,
// age), and the device labels it from a descriptor carrying schema version,
// source version, observation instant, completeness, page count, expiry,
// capacity and revocation policy. First-run offline, revoked or narrowed
// scope, a partial page, a cursor gap, expiry or capacity pressure label the
// dataset UNAVAILABLE or STALE, never complete or current.
//
// Real code under test: labelDataset, DatasetDescriptor, LeaseHolder,
// OfflinePreloadRepository, PreloadRowBudget / PreloadByteBudget and the Drift
// descriptor store on NativeDatabase.memory(). Only the HTTP boundary (`get`
// / `post`), the clock and the not-yet-approved local row projection
// (FakeSink) are faked.
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/dataset_label.dart';
import 'package:brightpath/core/offline/pull/drift_pull_stores.dart';
import 'package:brightpath/core/offline/pull/journey_descriptor.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/pull_partition.dart';
import 'package:brightpath/core/offline/pull/pull_stores.dart';
import 'package:brightpath/features/offline_preload/data/offline_preload_repository.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/offline/pull/pull_fakes.dart';

const _req = 'BP-OFFLINE-PRELOAD-001';

final _t0 = DateTime.utc(2026, 11, 1, 8);

Map<String, dynamic> _json({
  String status = 'AVAILABLE',
  String completeness = 'COMPLETE',
  List<String> reasons = const [],
  Duration expiresIn = const Duration(hours: 8),
  Duration leaseIn = const Duration(hours: 8),
  Map<String, int> maxRows = const {'students': 1000},
  int? maxBytes,
}) =>
    descriptorJson(
      status: status,
      completeness: completeness,
      reasons: reasons,
      observedAt: _t0,
      expiresAt: _t0.add(expiresIn),
      leaseExpiresAt: _t0.add(leaseIn),
    )..['capacity'] = {'max_rows': maxRows, 'max_bytes': maxBytes};

Map<String, dynamic> _page(
  Map<String, dynamic> dataset, {
  List<Map<String, dynamic>> students = const [],
}) =>
    {
      'success': true,
      'data': {
        'dataset': dataset,
        'collections': {
          'students': students,
          'classes': <Object>[],
          'subjects': <Object>[],
          'attendance': <Object>[],
          'messages': <Object>[],
        },
        'next_cursor': null,
      },
    };

DatasetLabel _pure(
  Map<String, dynamic> json, {
  DateTime? at,
  String? lockReason,
}) =>
    labelDataset(
      stored: StoredDataset(
        partitionKey: 'p',
        descriptor: DatasetDescriptor.tryParse(json),
        custody: null,
        lockReason: lockReason,
      ),
      journey: staffPreloadJourney,
      online: true,
      leaseRefusal: null,
      wallNow: at ?? _t0.add(const Duration(minutes: 30)),
    );

class _World {
  _World({required Future<Response<dynamic>> Function(String) answer}) {
    db = AppDatabase(NativeDatabase.memory());
    store = DriftDatasetDescriptorStore(db);
    fence.activate(p);
    holder = LeaseHolder(
      store: store,
      post: (path, {data, options}) async => ok(null, path),
      fence: fence,
      profileEnabled: true,
      monotonic: FakeMonotonic(),
      wallClock: () => wall,
    );
    repo = OfflinePreloadRepository(
      get: (path, {queryParameters}) {
        requests++;
        return answer(path);
      },
      descriptors: store,
      leases: holder,
      transactions: DriftTransactionRunner(db),
      sink: FakeSink(rows),
      fence: fence,
      profileEnabled: true,
      wallClock: () => wall,
    );
  }

  late final AppDatabase db;
  late final DriftDatasetDescriptorStore store;
  late final LeaseHolder holder;
  late final OfflinePreloadRepository repo;
  final fence = PartitionFence();
  final rows = FakeWorld();
  final PullPartition p = partition();
  DateTime wall = _t0.add(const Duration(minutes: 30));
  int requests = 0;

  Future<void> observe(Map<String, dynamic> json) =>
      holder.observe(p, DatasetDescriptor.tryParse(json)!);

  Future<DatasetLabel> label({bool online = true}) =>
      repo.label(p, online: online);
}

void main() {
  test(
      '$_req FR-001: only a descriptor with schema version, source version, '
      'observation instant, completeness, expiry, capacity and revocation '
      'policy is complete; any missing part or another schema version is '
      'UNAVAILABLE', () {
    final complete = _pure(_json());
    expect(complete.state, DatasetDisplayState.completeAsOf);
    expect(complete.observedAt, _t0);

    final noSource = _json()..['source_version'] = null;
    expect(_pure(noSource).state, DatasetDisplayState.unavailable);
    expect(_pure(noSource).reasons, ['SOURCE_VERSION_UNSET']);

    final noCapacity = _json()..remove('capacity');
    expect(_pure(noCapacity).state, DatasetDisplayState.unavailable);
    expect(_pure(noCapacity).reasons, ['CAPACITY_UNSET']);
    final emptyCapacity = _json(maxRows: const {});
    expect(_pure(emptyCapacity).reasons, ['CAPACITY_UNSET']);

    final noExpiry = _json()..['expires_at'] = null;
    expect(_pure(noExpiry).reasons, ['EXPIRY_POLICY_UNSET']);

    final noRevocation = _json()..['revocation_policy'] = ' ';
    expect(_pure(noRevocation).reasons, ['REVOCATION_POLICY_UNSET']);

    final otherSchema = _json()..['schema_version'] = 2;
    expect(_pure(otherSchema).reasons, ['SCHEMA_INCOMPATIBLE']);

    final noCompleteness = _json()..remove('completeness');
    expect(_pure(noCompleteness).reasons, ['DESCRIPTOR_UNREADABLE']);
    for (final l in [
      _pure(noSource),
      _pure(noCapacity),
      _pure(noExpiry),
      _pure(noRevocation),
      _pure(otherSchema),
      _pure(noCompleteness),
    ]) {
      expect(l.isComplete, isFalse);
      expect(l.deviceLossBoundary, isNull);
    }
  });

  test(
      '$_req FR-001: a partial page, a cursor gap, narrowed scope or capacity '
      'truncation is never complete even when the status says AVAILABLE', () {
    final partial = _pure(_json(completeness: 'PARTIAL'));
    expect(partial.state, DatasetDisplayState.unavailable);
    expect(partial.reasons, ['PARTIAL_PAGE']);
    expect(partial.isComplete, isFalse);

    for (final reason in [
      'CURSOR_GAP',
      'CAPACITY_CAP_REACHED',
      'SCOPE_NARROWED',
      'PARTIAL_PAGE',
    ]) {
      final l = _pure(_json(reasons: [reason]));
      expect(l.isComplete, isFalse, reason: reason);
      expect(l.reasons, [reason]);
      expect(
        l.state,
        anyOf(DatasetDisplayState.unavailable, DatasetDisplayState.stale),
      );
    }
  });

  test(
      '$_req FR-001: a complete copy turns STALE once its expiry passes, even '
      'while the lease is still active', () async {
    final w = _World(answer: (path) async => ok(null, path));
    addTearDown(w.db.close);
    await w.observe(
      _json(
        expiresIn: const Duration(hours: 2),
        leaseIn: const Duration(hours: 8),
      ),
    );
    w.wall = _t0.add(const Duration(hours: 1));
    expect((await w.label()).state, DatasetDisplayState.completeAsOf);

    w.wall = _t0.add(const Duration(hours: 3));
    final expired = await w.label();
    expect(expired.state, DatasetDisplayState.stale);
    expect(expired.reasons, ['LEASE_EXPIRED']);
    expect(expired.isComplete, isFalse);
    expect(expired.observedAt, _t0);
  });

  test(
      '$_req FR-001: revoked scope learned from a refused preload and a '
      'narrowed or gapped dataset lock the stored copy as STALE, never '
      'current', () async {
    var answer = (String path) async => ok(null, path);
    final w = _World(answer: (path) => answer(path));
    addTearDown(w.db.close);

    await w.observe(_json());
    expect((await w.label()).state, DatasetDisplayState.completeAsOf);

    // Refresh refused: the server observes the scope was revoked.
    answer = (path) async =>
        throw refusal(path, 403, 'SYNC.PRELOAD.SCOPE_REVOKED');
    expect(await w.repo.preload(w.p), 'SYNC.PRELOAD.SCOPE_REVOKED');
    expect((await w.store.read(w.p))!.lockReason, 'SYNC.PRELOAD.SCOPE_REVOKED');
    final revoked = await w.label();
    expect(revoked.state, DatasetDisplayState.stale);
    expect(revoked.reasons, ['SYNC.PRELOAD.SCOPE_REVOKED']);
    expect(revoked.isComplete, isFalse);
    // The stored lock alone, with no lease refusal, keeps a complete
    // descriptor STALE.
    final lockedOnly = _pure(_json(), lockReason: 'SCOPE_REVOKED');
    expect(lockedOnly.state, DatasetDisplayState.stale);
    expect(lockedOnly.reasons, ['SCOPE_REVOKED']);

    // A fresh complete observation, then a narrowed scope descriptor.
    await w.observe(_json());
    expect((await w.label()).state, DatasetDisplayState.completeAsOf);
    await w.observe(
      _json(
        status: 'STALE',
        completeness: 'PARTIAL',
        reasons: const ['SCOPE_NARROWED'],
      ),
    );
    expect((await w.store.read(w.p))!.lockReason, 'SCOPE_NARROWED');
    expect((await w.label()).state, DatasetDisplayState.stale);

    // The server answers a preload page with a cursor gap (rows changed
    // behind the keyset): the copy locks as STALE with CURSOR_GAP.
    await w.observe(_json());
    answer = (path) async => ok(
          _page(
            _json(
              status: 'STALE',
              completeness: 'PARTIAL',
              reasons: const ['CURSOR_GAP'],
            ),
          ),
          path,
        );
    await w.repo.preload(w.p);
    expect((await w.store.read(w.p))!.lockReason, 'CURSOR_GAP');
    final gapped = await w.label();
    expect(gapped.state, DatasetDisplayState.stale);
    expect(gapped.reasons, ['CURSOR_GAP']);
  });

  test(
      '$_req FR-001: a page over the declared row or byte limit is refused '
      'before any write and locks the existing copy STALE until a fresh '
      'observation within limits', () async {
    var answer = (String path) async => ok(null, path);
    final w = _World(answer: (path) => answer(path));
    addTearDown(w.db.close);
    final students = [
      for (var i = 0; i < 3; i++) {'id': 's$i', 'name': 'n$i'},
    ];

    await w.observe(_json(maxRows: const {'students': 2}));
    expect((await w.label()).state, DatasetDisplayState.completeAsOf);

    // Three students against a two-row bound: refused, nothing written.
    answer = (path) async => ok(
          _page(_json(maxRows: const {'students': 2}), students: students),
          path,
        );
    expect(await w.repo.preload(w.p), reasonPageOverBound);
    expect(w.rows.rows[w.p.key], isNull);
    final overRows = await w.label();
    expect(overRows.state, DatasetDisplayState.stale);
    expect(overRows.reasons, [reasonPageOverBound]);
    expect(overRows.isComplete, isFalse);

    // Within the bound: stored, and the fresh observation is complete again.
    answer = (path) async => ok(
          _page(
            _json(maxRows: const {'students': 2}),
            students: students.take(2).toList(),
          ),
          path,
        );
    expect(await w.repo.preload(w.p), isNull);
    expect(w.rows.rows[w.p.key]?['students'], hasLength(2));
    expect((await w.label()).state, DatasetDisplayState.completeAsOf);

    // A byte bound smaller than the page: refused and locked the same way.
    answer = (path) async => ok(
          _page(_json(maxBytes: 10), students: students.take(1).toList()),
          path,
        );
    expect(await w.repo.preload(w.p), reasonStorageBoundExceeded);
    expect(w.rows.rows[w.p.key]?['students'], hasLength(2));
    final overBytes = await w.label();
    expect(overBytes.state, DatasetDisplayState.stale);
    expect(overBytes.reasons, [reasonStorageBoundExceeded]);
  });

  test(
      '$_req FR-001: first run offline is UNAVAILABLE and a dataset outside '
      'the admitted list is refused before any request', () async {
    final w = _World(answer: (path) async => throw offline(path));
    addTearDown(w.db.close);

    expect(await w.repo.preload(w.p), reasonFirstRunOffline);
    final first = await w.label(online: false);
    expect(first.state, DatasetDisplayState.unavailable);
    expect(first.reasons, [reasonFirstRunOffline]);
    expect(first.observedAt, isNull);
    expect(w.requests, 1);

    final unlisted = partition(dataset: 'unlisted_dataset');
    w.fence.activate(unlisted);
    expect(w.repo.activationRefusal(unlisted), reasonJourneyNotAdmitted);
    expect(await w.repo.preload(unlisted), reasonJourneyNotAdmitted);
    expect(w.requests, 1);
    final l = await w.repo.label(unlisted, online: true);
    expect(l.state, DatasetDisplayState.unavailable);
    expect(l.reasons.first, reasonJourneyNotAdmitted);
  });
}
