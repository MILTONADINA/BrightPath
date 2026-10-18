import 'dart:async';

import 'package:brightpath/core/offline/cache_refresh_contract.dart';
import 'package:flutter_test/flutter_test.dart';

class _Row {
  const _Row(this.id, this.range, this.content);

  final String id;
  final String range;
  final String content;
}

void main() {
  test('I1 authoritative empty clears; failed refresh performs no cache work',
      () async {
    var cached = [const _Row('deleted', 'all', 'stale payload')];
    var reads = 0;
    var writes = 0;
    Future<List<_Row>> read() async {
      reads++;
      return cached;
    }

    Future<void> upsert(List<_Row> rows) async {
      writes++;
      cached = [...cached, ...rows];
    }

    Future<void> replace(List<_Row> rows) async {
      writes++;
      cached = rows;
    }

    final cleared = await applyAuthoritativeSnapshot<_Row>(
      requestSucceeded: true,
      responseIsPartialOrCapped: false,
      serverRows: const [],
      keyOf: (row) => row.id,
      coveredRange: entireCacheScope,
      loadToken: beginScopedCacheLoad('helper:i1:empty'),
      readCached: read,
      upsertRows: upsert,
      replaceRows: replace,
    );
    expect(cleared, CacheApplyOutcome.reconciled);
    expect(cached, isEmpty);
    expect(cached.length, 0);
    expect((reads, writes), (1, 1));

    cached = [const _Row('offline-survivor', 'all', 'keep on failure')];
    reads = 0;
    writes = 0;
    final failed = await applyAuthoritativeSnapshot<_Row>(
      requestSucceeded: false,
      responseIsPartialOrCapped: false,
      serverRows: const [],
      keyOf: (row) => row.id,
      coveredRange: entireCacheScope,
      loadToken: beginScopedCacheLoad('helper:i1:failed'),
      readCached: read,
      upsertRows: upsert,
      replaceRows: replace,
    );
    expect(failed, CacheApplyOutcome.ignoredFailedRequest);
    expect(cached, hasLength(1));
    expect(cached.single.id, 'offline-survivor');
    expect(cached.single.content, 'keep on failure');
    expect((reads, writes), (0, 0));
  });

  test('I2 partial page upserts returned rows without pruning older cache',
      () async {
    var cached = [const _Row('older-valid', 'all', 'tagged history')];
    final outcome = await applyAuthoritativeSnapshot<_Row>(
      requestSucceeded: true,
      responseIsPartialOrCapped: true,
      serverRows: const [_Row('newest', 'all', 'page row')],
      keyOf: (row) => row.id,
      coveredRange: entireCacheScope,
      loadToken: beginScopedCacheLoad('helper:i2'),
      readCached: () async => cached,
      upsertRows: (rows) async => cached = [...cached, ...rows],
      replaceRows: (rows) async => cached = rows,
    );

    expect(outcome, CacheApplyOutcome.upserted);
    expect(cached, hasLength(2));
    expect(cached.map((row) => row.id), ['older-valid', 'newest']);
    expect(cached.first.content, 'tagged history');
  });

  test('I3 complete response prunes only its explicit covered key range',
      () async {
    var cached = const [
      _Row('deleted-in-range', 'today', 'must disappear'),
      _Row('retained-in-range', 'today', 'old value'),
      _Row('outside-range', 'yesterday', 'must survive'),
    ];
    await applyAuthoritativeSnapshot<_Row>(
      requestSucceeded: true,
      responseIsPartialOrCapped: false,
      serverRows: const [
        _Row('retained-in-range', 'today', 'authoritative value'),
      ],
      keyOf: (row) => row.id,
      coveredRange: (row) => row.range == 'today',
      loadToken: beginScopedCacheLoad('helper:i3'),
      readCached: () async => cached,
      upsertRows: (_) async {},
      replaceRows: (rows) async => cached = rows,
    );

    expect(cached, hasLength(2));
    expect(cached.map((row) => row.id).toSet(), {
      'retained-in-range',
      'outside-range',
    });
    expect(
      cached.singleWhere((row) => row.id == 'retained-in-range').content,
      'authoritative value',
    );
    expect(
      cached.singleWhere((row) => row.id == 'outside-range').content,
      'must survive',
    );
  });

  test('I4 superseded token is checked again immediately before cache write',
      () async {
    final readGate = Completer<List<_Row>>();
    var writes = 0;
    final older = beginScopedCacheLoad('helper:i4');
    final pending = applyAuthoritativeSnapshot<_Row>(
      requestSucceeded: true,
      responseIsPartialOrCapped: false,
      serverRows: const [_Row('stale', 'all', 'must not land')],
      keyOf: (row) => row.id,
      coveredRange: entireCacheScope,
      loadToken: older,
      readCached: () => readGate.future,
      upsertRows: (_) async => writes++,
      replaceRows: (_) async => writes++,
    );
    final newer = beginScopedCacheLoad('helper:i4');
    readGate.complete(const [_Row('newer-cache', 'all', 'keep')]);

    expect(await pending, CacheApplyOutcome.ignoredStaleLoad);
    expect(writes, 0);
    expect(older.isCurrent, isFalse);
    expect(newer.isCurrent, isTrue);
  });

  test(
      'I4 overlapping ranges keep newer narrow rows while older broad rows still reconcile',
      () async {
    var cached = const [
      _Row('today', 'today', 'cache-before-loads'),
      _Row('yesterday', 'yesterday', 'cache-before-loads'),
    ];
    Future<List<_Row>> read() async => cached;
    Future<void> upsert(List<_Row> rows) async {
      final byId = {for (final row in cached) row.id: row};
      for (final row in rows) {
        byId[row.id] = row;
      }
      cached = byId.values.toList();
    }

    Future<void> replace(List<_Row> rows) async => cached = rows;

    final broad = beginScopedCacheLoad(
      'helper:overlap:all',
      durableScope: 'helper:overlap:owner',
    );
    final narrow = beginScopedCacheLoad(
      'helper:overlap:today',
      durableScope: 'helper:overlap:owner',
    );
    await applyAuthoritativeSnapshot<_Row>(
      requestSucceeded: true,
      responseIsPartialOrCapped: false,
      serverRows: const [_Row('today', 'today', 'narrow-newer')],
      keyOf: (row) => row.id,
      coveredRange: (row) => row.range == 'today',
      loadToken: narrow,
      readCached: read,
      upsertRows: upsert,
      replaceRows: replace,
    );
    await applyAuthoritativeSnapshot<_Row>(
      requestSucceeded: true,
      responseIsPartialOrCapped: false,
      serverRows: const [
        _Row('today', 'today', 'broad-stale-early-page'),
        _Row('yesterday', 'yesterday', 'broad-fresh-late-page'),
      ],
      keyOf: (row) => row.id,
      coveredRange: entireCacheScope,
      loadToken: broad,
      readCached: read,
      upsertRows: upsert,
      replaceRows: replace,
    );

    expect(cached, hasLength(2));
    expect(
      cached.singleWhere((row) => row.id == 'today').content,
      'narrow-newer',
    );
    expect(
      cached.singleWhere((row) => row.id == 'yesterday').content,
      'broad-fresh-late-page',
    );
    broad.invalidate();
    narrow.invalidate();
  });

  test(
      'I4 additive rows committed after load start survive without preserving pre-start deletions',
      () async {
    var cached = const [_Row('deleted-before-start', 'all', 'remove me')];
    Future<List<_Row>> read() async => cached;
    Future<void> upsert(List<_Row> rows) async {
      final byId = {for (final row in cached) row.id: row};
      for (final row in rows) {
        byId[row.id] = row;
      }
      cached = byId.values.toList(growable: false);
    }

    final token = beginScopedCacheLoad('helper:additive');
    await applyAdditiveCacheRows<_Row>(
      durableScope: token.durableScope,
      rows: const [_Row('realtime', 'all', 'committed-after-start')],
      keyOf: (row) => row.id,
      upsertRows: upsert,
    );
    await applyAuthoritativeSnapshot<_Row>(
      requestSucceeded: true,
      responseIsPartialOrCapped: false,
      serverRows: const [_Row('history', 'all', 'snapshot-row')],
      keyOf: (row) => row.id,
      coveredRange: entireCacheScope,
      loadToken: token,
      readCached: read,
      upsertRows: upsert,
      replaceRows: (rows) async => cached = rows,
    );

    expect(cached, hasLength(2));
    expect(cached.map((row) => row.id).toSet(), {'history', 'realtime'});
    expect(
      cached.singleWhere((row) => row.id == 'realtime').content,
      'committed-after-start',
    );
    expect(cached.any((row) => row.id == 'deleted-before-start'), isFalse);
    token.invalidate();
  });

  test('I5 current envelopes decode and legacy shapes migrate explicitly', () {
    final encoded = encodeVersionedCachePayload(
      version: 2,
      payload: const {'tag': 'current-row'},
    );
    expect(
      decodeVersionedCachePayload(
        record: encoded,
        currentVersion: 2,
        migrateLegacy: (_) => null,
      ),
      {'tag': 'current-row'},
    );
    expect(
      decodeVersionedCachePayload(
        record: const {'legacy_tag': 'pre-upgrade-row'},
        currentVersion: 2,
        migrateLegacy: (legacy) => {'tag': legacy['legacy_tag']},
      ),
      {'tag': 'pre-upgrade-row'},
    );
    expect(
      decodeVersionedCachePayload(
        record: encodeVersionedCachePayload(
          version: 1,
          payload: const {'tag': 'unsupported-row'},
        ),
        currentVersion: 2,
        migrateLegacy: (_) => const {'tag': 'must-not-run'},
      ),
      isNull,
    );
  });

  test('I6 first contiguous overlap stops at the newest known page row', () {
    const page = [
      _Row('missed-2', 'all', 'new gap row'),
      _Row('known-newest', 'all', 'first overlap'),
      _Row('known-oldest', 'all', 'later overlap'),
    ];
    final overlap = firstContiguousOverlap<_Row>(
      page: page,
      knownKeys: {'known-newest', 'known-oldest'},
      keyOf: (row) => row.id,
    );

    expect(overlap?.id, 'known-newest');
    expect(overlap?.content, 'first overlap');
    expect(
      firstContiguousOverlap<_Row>(
        page: page.take(1),
        knownKeys: {'known-newest'},
        keyOf: (row) => row.id,
      ),
      isNull,
    );
  });
}
