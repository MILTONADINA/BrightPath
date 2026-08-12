import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/cache_refresh_contract.dart';
import 'package:brightpath/features/clinic/data/clinic_visit_history_cache.dart';
import 'package:brightpath/features/clinic/models/clinic_visit.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

ClinicVisit _visit(String id, String date, String complaint) => ClinicVisit(
      id: id,
      studentId: 'student-$id',
      complaint: complaint,
      visitDate: date,
      visitTime: '09:00:00',
      createdAt: '${date}T09:00:00.000Z',
    );

Future<CacheApplyOutcome> _refresh(
  ClinicVisitHistoryCache cache, {
  required Iterable<ClinicVisit> visits,
  bool succeeded = true,
  bool partialOrCapped = false,
  CacheKeyRange<ClinicVisit> coveredRange = entireCacheScope,
}) =>
    cache.applyServerRefresh(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
      visits: visits,
      requestSucceeded: succeeded,
      responseIsPartialOrCapped: partialOrCapped,
      coveredRange: coveredRange,
      loadToken: beginScopedCacheLoad('clinic:test:tenant-1:nurse-1'),
    );

void main() {
  late AppDatabase db;
  late ClinicVisitHistoryCache cache;

  setUp(() {
    db = AppDatabase(NativeDatabase.memory());
    cache = ClinicVisitHistoryCache(db.clinicVisitsDao);
  });
  tearDown(() => db.close());

  test('[R101-5 regression] authoritative replacement prunes missing visits',
      () async {
    await _refresh(
      cache,
      visits: [
        _visit('deleted-visit', '2026-08-11', 'must disappear'),
        _visit('retained-visit', '2026-08-10', 'old retained payload'),
      ],
    );
    await _refresh(
      cache,
      visits: [
        _visit('retained-visit', '2026-08-10', 'authoritative update'),
        _visit('new-visit', '2026-08-12', 'new authoritative row'),
      ],
    );

    final refreshed = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(refreshed, hasLength(2));
    expect(refreshed.map((visit) => visit.id).toSet(), {
      'retained-visit',
      'new-visit',
    });
    expect(
      refreshed.singleWhere((visit) => visit.id == 'retained-visit').complaint,
      'authoritative update',
    );
    expect(refreshed.any((visit) => visit.id == 'deleted-visit'), isFalse);
  });

  test('[R101-5 regression] authoritative empty replacement clears owner',
      () async {
    await _refresh(
      cache,
      visits: [_visit('deleted-visit', '2026-08-11', 'must disappear')],
    );
    await _refresh(
      cache,
      visits: const [],
    );

    final refreshed = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(refreshed, isEmpty);
    expect(refreshed.length, 0);
  });

  test('[R101-5 preservation] offline read serves the stored tagged snapshot',
      () async {
    await _refresh(
      cache,
      visits: [
        _visit('offline-a', '2026-08-12', 'offline headache'),
        _visit('offline-b', '2026-08-11', 'offline fever'),
      ],
    );

    final offline = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(offline, hasLength(2));
    expect(offline.map((visit) => visit.id), ['offline-a', 'offline-b']);
    expect(offline.map((visit) => visit.complaint), [
      'offline headache',
      'offline fever',
    ]);
  });

  test('[R101 cache I1] failed refresh leaves tagged cache untouched',
      () async {
    await _refresh(
      cache,
      visits: [_visit('cached-before-failure', '2026-08-11', 'keep me')],
    );
    final outcome = await _refresh(
      cache,
      visits: [_visit('untrusted-response', '2026-08-12', 'must not land')],
      succeeded: false,
    );

    final offline = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(outcome, CacheApplyOutcome.ignoredFailedRequest);
    expect(offline, hasLength(1));
    expect(offline.single.id, 'cached-before-failure');
    expect(offline.single.complaint, 'keep me');
  });

  test('[R101 cache I4] superseded clinic load cannot replace newer cache',
      () async {
    await _refresh(
      cache,
      visits: [_visit('new-owner-row', '2026-08-12', 'must survive')],
    );
    final stale = beginScopedCacheLoad('clinic:race:tenant-1:nurse-1');
    beginScopedCacheLoad('clinic:race:tenant-1:nurse-1');
    final outcome = await cache.applyServerRefresh(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
      visits: [_visit('stale-row', '2026-08-11', 'must not land')],
      requestSucceeded: true,
      responseIsPartialOrCapped: false,
      coveredRange: entireCacheScope,
      loadToken: stale,
    );

    final offline = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(outcome, CacheApplyOutcome.ignoredStaleLoad);
    expect(offline, hasLength(1));
    expect(offline.single.id, 'new-owner-row');
    expect(offline.single.complaint, 'must survive');
  });

  test('[R101-5 preservation] date refresh retains other days', () async {
    await _refresh(
      cache,
      visits: [
        _visit('today-deleted', '2026-08-12', 'deleted today'),
        _visit('older-retained', '2026-08-11', 'retained yesterday'),
      ],
    );
    await _refresh(
      cache,
      visits: const [],
      coveredRange: (visit) => visit.visitDate == '2026-08-12',
    );

    final refreshed = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(refreshed, hasLength(1));
    expect(refreshed.single.id, 'older-retained');
    expect(refreshed.single.complaint, 'retained yesterday');
  });

  test('[R101 cache I2] capped newest rows preserve older valid history',
      () async {
    await _refresh(
      cache,
      visits: [_visit('older-valid', '2025-01-01', 'tagged old history')],
    );
    await _refresh(
      cache,
      visits: [
        for (var i = 0; i < 100; i++)
          _visit('newest-$i', '2026-08-12', 'capped row $i'),
      ],
      partialOrCapped: true,
    );

    final refreshed = await cache.read(
      tenantId: 'tenant-1',
      userId: 'nurse-1',
    );
    expect(refreshed, hasLength(101));
    expect(
      refreshed.singleWhere((visit) => visit.id == 'older-valid').complaint,
      'tagged old history',
    );
    expect(
      refreshed.where((visit) => visit.id.startsWith('newest-')),
      hasLength(100),
    );
  });
}
