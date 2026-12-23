// One ordering rule for every writer (FR-003, FR-016): an answer applies only
// to the copy it was asked from. A revocation observed, or a write committed,
// after the request was sent discards it.
import 'dart:async';

import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_projection.dart';
import 'package:brightpath/core/offline/pull/pull_stores.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'projection_support.dart';
import 'pull_fakes.dart';

const _revoked = 'SYNC.LEASE.REVOKED';

final _approval = PullProjectionApproval(
  tables: {
    for (final table in [
      'students',
      'classes',
      'subjects',
      'attendance',
      'messages',
    ])
      table: const ApprovedPullTable(columns: {'first_name'}, maxRows: 10),
  },
  maxBytes: 100000,
);

Map<String, dynamic> _page(String id, String cursor) => pack(
      rows: {
        'students': [
          {'id': id, 'first_name': 'A'},
        ],
      },
      cursor: cursor,
    );

/// A request that is out, with its answer held.
class _Held<T> {
  _Held(this.outcome, this._reply);
  final Future<T> outcome;
  final Completer<Response<dynamic>> _reply;
  void answer(Map<String, dynamic> body) => _reply.complete(ok(body, '/sync'));
  void fail(DioException error) => _reply.completeError(error);
}

Future<_Held<String?>> _heldPreload(ProjectionHarness h) async {
  final asked = Completer<void>();
  final reply = Completer<Response<dynamic>>();
  final outcome = h.preloader((path) {
    asked.complete();
    return reply.future;
  }).preload(partition());
  await asked.future;
  return _Held(outcome, reply);
}

Future<_Held<PullOutcome>> _heldPull(ProjectionHarness h) async {
  final asked = Completer<void>();
  final reply = Completer<Response<dynamic>>();
  h.answer = (path) {
    asked.complete();
    return reply.future;
  };
  final outcome = h.pull(tables: ['students']);
  await asked.future;
  return _Held(outcome, reply);
}

/// Runs [after] once, right after the first transaction commits.
class _AfterFirstCommit implements LocalTransactionRunner {
  _AfterFirstCommit(this.inner, this.after);
  final LocalTransactionRunner inner;
  final Future<void> Function() after;
  bool _done = false;

  @override
  Future<T> run<T>(Future<T> Function() body) async {
    final result = await inner.run(body);
    if (!_done) {
      _done = true;
      await after();
    }
    return result;
  }
}

void main() {
  late ProjectionHarness h;

  setUp(() => h = ProjectionHarness(approval: _approval));
  tearDown(() => h.db.close());

  Future<void> seed() async {
    expect(
      await h
          .preloader((p) async => ok(preloadBody(['old']), p))
          .preload(partition()),
      isNull,
    );
  }

  Future<void> revocationSeenByAPull() async {
    h.answer = (p) async => throw refusal(p, 403, _revoked);
    expect(await h.pull(tables: ['students']), PullOutcome.locked);
  }

  test(
    'BP-OFFLINE-PRELOAD-001 FR-031 (AC-1): a preload answer asked before a revocation writes '
    'nothing and leaves the lock',
    () async {
      await seed();
      final held = await _heldPreload(h);
      await h.descriptors.lock(partition(), _revoked);
      held.answer(preloadBody(['late']));

      expect(await held.outcome, _revoked);
      expect((await h.stored()).keys, ['students/old']);
      expect(await h.lockReason(), _revoked);
    },
  );

  test(
    'BP-OFFLINE-PRELOAD-001: a revocation seen with nothing stored still stops '
    'the preload that was out',
    () async {
      final held = await _heldPreload(h);
      await revocationSeenByAPull();
      held.answer(preloadBody(['late']));

      expect(await held.outcome, 'SYNC.PRELOAD.SCOPE_REVOKED');
      expect(await h.totalRows(), 0);
    },
  );

  test(
    'BP-OFFLINE-PRELOAD-001: on a copy already locked for capacity, a '
    'revocation seen meanwhile still wins',
    () async {
      await seed();
      await h.descriptors.lock(partition(), reasonPageOverBound);
      final held = await _heldPreload(h);
      await h
          .preloader(
            (p) async => throw refusal(p, 403, 'SYNC.PRELOAD.SCOPE_REVOKED'),
          )
          .preload(partition());
      held.answer(preloadBody(['late']));

      expect(await held.outcome, isNotNull);
      expect((await h.stored()).keys, ['students/old']);
      expect(await h.lockReason(), isNotNull);
    },
  );

  test(
    'BP-OFFLINE-PRELOAD-001 FR-031 (AC-4): a preload asked after the revocation refreshes '
    'the locked copy',
    () async {
      await seed();
      await h.descriptors.lock(partition(), _revoked);
      final held = await _heldPreload(h);
      held.answer(preloadBody(['fresh']));

      expect(await held.outcome, isNull);
      expect((await h.stored()).keys, ['students/fresh']);
      expect(await h.lockReason(), isNull);
    },
  );

  test(
    'BP-OFFLINE-PRELOAD-001: a late refusal carrying a dataset label does not '
    'unlock the copy',
    () async {
      await seed();
      final held = await _heldPreload(h);
      await h.descriptors.lock(partition(), _revoked);
      held.fail(
        refusal('/preload', 409, 'SYNC.CURSOR.RESYNC_REQUIRED', {
          'resync': 'FULL',
          'dataset': descriptorJson(observedAt: DateTime.utc(2026)),
        }),
      );

      await held.outcome;
      expect(await h.lockReason(), _revoked);
    },
  );

  test(
    'BP-OFFLINE-PRELOAD-001: no further page is asked once authority is lost',
    () async {
      await seed();
      var requests = 0;
      final refused = await h.preloader(
        (p) async {
          requests++;
          return ok(preloadBody(['p$requests'], next: 'n$requests'), p);
        },
        through: _AfterFirstCommit(h.transactions, revocationSeenByAPull),
      ).preload(partition());

      expect(refused, _revoked);
      expect(requests, 1);
      expect(await h.lockReason(), _revoked);
    },
  );

  // The loop once per state its own page can write: only lost authority and a
  // bound stop it. A stale dataset locks its own copy and still has page two.
  final states = <String, (String, String, int, String?, List<String>)>{
    'fresh': ('AVAILABLE', 'ACTIVE', 2, null, ['p1', 'p2']),
    'stale': ('STALE', 'ACTIVE', 2, null, ['p1', 'p2']),
    'with a revoked lease': (
      'AVAILABLE',
      'REVOKED',
      1,
      'LEASE_REVOKED',
      ['p1']
    ),
    'with an expired lease': (
      'AVAILABLE',
      'EXPIRED',
      1,
      'LEASE_EXPIRED',
      ['p1']
    ),
  };
  for (final MapEntry(key: name, value: state) in states.entries) {
    final (status, lease, asks, refused, stored) = state;
    test(
      'BP-OFFLINE-PRELOAD-001 FR-031 (AC-5): a two page preload of a dataset $name asks for '
      '$asks page(s)',
      () async {
        var requests = 0;
        final result = await h.preloader((p) async {
          requests++;
          final body = preloadBody(
            ['p$requests'],
            next: requests < 2 ? 'n' : null,
          );
          (body['data'] as Map)['dataset'] = descriptorJson(
            status: status,
            leaseState: lease,
            observedAt: DateTime.utc(2026),
          );
          return ok(body, p);
        }).preload(partition());

        expect(requests, asks);
        expect(result, refused);
        expect(
          (await h.stored()).keys.toList(),
          [for (final id in stored) 'students/$id'],
        );
      },
    );
  }

  test(
    'BP-OFFLINE-PRELOAD-001: a second page over the row bound stops the run '
    'and keeps the first',
    () async {
      var requests = 0;
      final result = await h.preloader((p) async {
        requests++;
        return ok(
          preloadBody(
            [for (var i = 0; i < 6; i++) 'p$requests-$i'],
            next: requests < 3 ? 'n$requests' : null,
          ),
          p,
        );
      }).preload(partition());

      expect(requests, 2);
      expect(result, reasonPageOverBound);
      expect(await h.totalRows(), 6);
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-031 (AC-2): a pull answer asked before a revocation is dropped '
    'even with nothing stored',
    () async {
      final held = await _heldPull(h);
      await revocationSeenByAPull();
      held.answer(_page('late', 'c1.sig'));

      expect(await held.outcome, PullOutcome.locked);
      expect(await h.totalRows(), 0);
      expect(await h.cursor(), isNull);
    },
  );

  DioException resyncRequired() => refusal(
        '/sync',
        409,
        'SYNC.CURSOR.RESYNC_REQUIRED',
        {'resync': 'FULL'},
      );

  test(
    'BP-OFFLINE-PULL-001 FR-031 (AC-6): a late resync refusal against a copy a preload '
    'replaced neither purges nor marks it',
    () async {
      final held = await _heldPull(h);
      await seed();
      held.fail(resyncRequired());

      expect(await held.outcome, PullOutcome.incomplete);
      expect((await h.stored()).keys, ['students/old']);
      expect(await h.checkpoints.read(partition()), isNull);
      expect(await h.lockReason(), isNull);
    },
  );

  test(
    'BP-OFFLINE-PULL-001: a late resync refusal leaves a newer pull and its '
    'cursor alone',
    () async {
      h.serve(_page('a', 'c1.sig'));
      expect(await h.pull(tables: ['students']), PullOutcome.applied);
      final held = await _heldPull(h);
      h.serve(_page('b', 'c2.sig'));
      expect(await h.pull(tables: ['students']), PullOutcome.applied);
      held.fail(resyncRequired());

      expect(await held.outcome, PullOutcome.incomplete);
      expect((await h.stored()).keys, ['students/a', 'students/b']);
      final checkpoint = (await h.checkpoints.read(partition()))!;
      expect(checkpoint.cursor, 'c2.sig');
      expect(checkpoint.resyncRequired, isFalse);
    },
  );

  test(
    'BP-OFFLINE-PULL-001: a late revocation against a replaced copy still '
    'locks it',
    () async {
      final held = await _heldPull(h);
      await seed();
      held.fail(refusal('/sync', 403, _revoked));

      expect(await held.outcome, PullOutcome.locked);
      expect(await h.lockReason(), _revoked);
    },
  );

  test(
    'BP-OFFLINE-PULL-001: a bootstrap pull overtaken by a preload is dropped',
    () async {
      final held = await _heldPull(h);
      await seed();
      held.answer(_page('older', 'c1.sig'));

      expect(await held.outcome, PullOutcome.incomplete);
      expect((await h.stored()).keys, ['students/old']);
      expect(await h.cursor(), isNull);
    },
  );

  test(
    'BP-OFFLINE-PRELOAD-001 FR-031 (AC-3): a preload overtaken by a bootstrap pull is '
    'dropped',
    () async {
      final held = await _heldPreload(h);
      h.serve(_page('newer', 'c1.sig'));
      expect(await h.pull(tables: ['students']), PullOutcome.applied);
      held.answer(preloadBody(['older']));

      expect(await held.outcome, 'CURSOR_GAP');
      expect((await h.stored()).keys, ['students/newer']);
      expect(await h.cursor(), 'c1.sig');
    },
  );

  test(
    'BP-OFFLINE-PRELOAD-001: a preload run stops when a pull changes the copy '
    'between its pages',
    () async {
      var requests = 0;
      final refused = await h.preloader(
        (p) async {
          requests++;
          return ok(preloadBody(['p$requests'], next: 'n$requests'), p);
        },
        through: _AfterFirstCommit(h.transactions, () async {
          h.serve(_page('newer', 'c1.sig'));
          expect(await h.pull(tables: ['students']), PullOutcome.applied);
        }),
      ).preload(partition());

      expect(refused, 'CURSOR_GAP');
      expect(requests, 1);
      expect((await h.stored()).keys, ['students/newer']);
    },
  );
}
