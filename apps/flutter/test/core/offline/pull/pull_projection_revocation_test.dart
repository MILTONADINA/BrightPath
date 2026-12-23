// One ordering rule for every writer (FR-003, FR-016): an answer applies only
// to the copy it was asked from. A revocation observed, or a write committed,
// after the request was sent discards it.
import 'dart:async';

import 'package:brightpath/core/offline/pull/dataset_descriptor.dart';
import 'package:brightpath/core/offline/pull/lease_holder.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:brightpath/core/offline/pull/pull_projection.dart';
import 'package:brightpath/core/offline/pull/pull_stores.dart';
import 'package:brightpath/features/offline_preload/widgets/dataset_status_card.dart';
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

      expect(await held.outcome, _revoked);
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

  final other = partition(school: 'school-2');

  Future<void> leaveTheSchool() => switchActivePartition(
        fence: h.fence,
        next: other,
        checkpoints: h.checkpoints,
        descriptors: h.descriptors,
        sink: h.sink,
        transactions: h.transactions,
      );

  /// Starts a lease renewal of the preloaded copy and holds its answer.
  Future<_Held<RenewOutcome>> heldRenewal() async {
    final asked = Completer<void>();
    final reply = Completer<Response<dynamic>>();
    final outcome = LeaseHolder(
      store: h.descriptors,
      post: (path, {data, options}) {
        asked.complete();
        return reply.future;
      },
      fence: h.fence,
      profileEnabled: true,
      monotonic: FakeMonotonic(),
    ).renew(partition());
    await asked.future;
    return _Held(outcome, reply);
  }

  // Every path that can carry a revocation, answered after the person moved to
  // another school: (start the request, answer it, the reason recorded).
  final late = <String, (Future<Future<void> Function()> Function(), String)>{
    'a refused pull': (
      () async {
        final held = await _heldPull(h);
        return () async {
          held.fail(refusal('/sync', 403, _revoked));
          await held.outcome;
        };
      },
      _revoked,
    ),
    'a refused preload': (
      () async {
        final held = await _heldPreload(h);
        return () async {
          held.fail(refusal('/preload', 403, _revoked));
          await held.outcome;
        };
      },
      _revoked,
    ),
    'a preload page whose lease is revoked': (
      () async {
        final held = await _heldPreload(h);
        return () async {
          final body = preloadBody(['late']);
          (body['data'] as Map)['dataset'] = descriptorJson(
            leaseState: 'REVOKED',
            observedAt: DateTime.utc(2026),
          );
          held.answer(body);
          await held.outcome;
        };
      },
      'LEASE_REVOKED',
    ),
    'a refused lease renewal': (
      () async {
        final held = await heldRenewal();
        return () async {
          held.fail(refusal('/renew', 403, _revoked));
          await held.outcome;
        };
      },
      _revoked,
    ),
    'a lease renewal that answers revoked': (
      () async {
        final held = await heldRenewal();
        return () async {
          final lease = descriptorJson(
            leaseState: 'REVOKED',
            observedAt: DateTime.utc(2026),
          )['lease'] as Map<String, dynamic>;
          held.answer({'success': true, 'data': lease});
          await held.outcome;
        };
      },
      'LEASE_REVOKED',
    ),
  };
  for (final MapEntry(key: name, value: writer) in late.entries) {
    final (start, reason) = writer;
    test(
      'BP-OFFLINE-PULL-001 FR-031 (AC-8): $name, arriving after a school '
      'switch, locks the school it names',
      () async {
        await seed();
        final arrive = await start();
        await leaveTheSchool();
        await arrive();

        expect(await h.lockReason(), reason);
        expect((await h.stored()).keys, ['students/old']);
        expect(await h.lockReason(other), isNull);
      },
    );
  }

  Map<String, dynamic> label({
    String lease = 'REVOKED',
    List<String> reasons = const [],
  }) =>
      {
        'dataset': descriptorJson(
          leaseState: lease,
          reasons: reasons,
          observedAt: DateTime.utc(2026),
        ),
      };

  DioException capacity(Map<String, dynamic> details) =>
      refusal('/preload', 422, 'SYNC.PRELOAD.CAPACITY', details);

  // What the answer says about access decides, not its status code.
  final labels = <String, (Map<String, dynamic>, String)>{
    'a revoked lease': (label(), 'LEASE_REVOKED'),
    'a revoked scope': (
      label(lease: 'ACTIVE', reasons: ['SCOPE_REVOKED']),
      'SCOPE_REVOKED',
    ),
  };
  final moves = <String, Future<void> Function()>{
    'overtaken by a pull': () async {
      h.serve(_page('newer', 'c1.sig'));
      expect(await h.pull(tables: ['students']), PullOutcome.applied);
    },
    'after a school switch': () => leaveTheSchool(),
  };
  for (final MapEntry(key: what, value: said) in labels.entries) {
    for (final MapEntry(key: moved, value: move) in moves.entries) {
      test(
        'BP-OFFLINE-PRELOAD-001: a capacity refusal labelling $what, $moved, '
        'still locks the copy',
        () async {
          await seed();
          final held = await _heldPreload(h);
          await move();
          held.fail(capacity(said.$1));
          await held.outcome;

          expect(await h.lockReason(), said.$2);
        },
      );
    }
  }

  test(
    'BP-OFFLINE-PULL-001: a pull or renewal refusal that labels a revoked lease '
    'locks under any status',
    () async {
      await seed();
      final renewal = await heldRenewal();
      renewal.fail(capacity(label()));
      expect(await renewal.outcome, RenewOutcome.locked);
      expect(await h.lockReason(), 'LEASE_REVOKED');

      await seed();
      h.answer = (p) async => throw capacity(label());
      expect(await h.pull(tables: ['students']), PullOutcome.locked);
      expect(await h.lockReason(), 'LEASE_REVOKED');
    },
  );

  DioException expired([String path = '/sync']) =>
      refusal(path, 401, 'UNAUTHORIZED');

  final signInAnswers = <String, DioException Function()>{
    'an expired token': expired,
    'a password change still owed': () =>
        refusal('/sync', 403, 'FORCE_PASSWORD_CHANGE'),
  };
  for (final MapEntry(key: what, value: answer) in signInAnswers.entries) {
    test(
      'BP-OFFLINE-PULL-001: after $what and signing in again the next pull '
      'applies and the rows were kept',
      () async {
        await seed();
        h.serve(_page('a', 'c1.sig'));
        expect(await h.pull(tables: ['students']), PullOutcome.applied);
        h.answer = (p) async => throw answer();

        expect(await h.pull(tables: ['students']), PullOutcome.signInRequired);
        expect(await h.lockReason(), isNull);
        expect((await h.stored()).keys, ['students/a']);

        h.serve(_page('b', 'c2.sig'));
        expect(await h.pull(tables: ['students']), PullOutcome.applied);
        expect(h.sent.last['cursor'], 'c1.sig');
        expect((await h.stored()).keys, ['students/a', 'students/b']);
      },
    );
  }

  test(
    'BP-OFFLINE-PRELOAD-001: after an expired token a preload keeps the copy, '
    'and the next one succeeds',
    () async {
      await seed();
      final held = await _heldPreload(h);
      held.fail(expired('/preload'));

      expect(await held.outcome, 'SIGN_IN_REQUIRED');
      expect(
        describeDatasetReason('SIGN_IN_REQUIRED'),
        'Sign in again to continue',
      );
      expect(await h.lockReason(), isNull);
      expect((await h.stored()).keys, ['students/old']);
      await seed();
    },
  );

  // A request still out at sign-out is answered 401: its session has ended.
  final outAtSignOut = <String, Future<Future<void> Function()> Function()>{
    'a pull': () async {
      final held = await _heldPull(h);
      return () async {
        held.fail(expired());
        await held.outcome;
      };
    },
    'a preload': () async {
      final held = await _heldPreload(h);
      return () async {
        held.fail(expired('/preload'));
        await held.outcome;
      };
    },
    'a lease renewal': () async {
      final held = await heldRenewal();
      return () async {
        held.fail(expired('/renew'));
        await held.outcome;
      };
    },
  };
  for (final MapEntry(key: what, value: start) in outAtSignOut.entries) {
    test(
      'BP-OFFLINE-PULL-001: $what answered 401 after sign-out records no lock',
      () async {
        await seed();
        final arrive = await start();
        // Sign-out: the store is wiped and the fence has no partition.
        for (final table in h.db.allTables) {
          await h.db.delete(table).go();
        }
        h.fence.activate(null);
        await arrive();

        expect(
          await h.db.select(h.db.offlineDatasetDescriptors).get(),
          isEmpty,
        );
        expect(await h.db.select(h.db.pulledCopyStates).get(), isEmpty);
        h.fence.activate(partition());
        h.serve(_page('again', 'c1.sig'));
        expect(await h.pull(tables: ['students']), PullOutcome.applied);
      },
    );
  }

  test(
    'BP-OFFLINE-PRELOAD-001: a preload page whose lease is revoked still locks '
    'when another writer overtook it',
    () async {
      final held = await _heldPreload(h);
      h.serve(_page('newer', 'c1.sig'));
      expect(await h.pull(tables: ['students']), PullOutcome.applied);
      final body = preloadBody(['late']);
      (body['data'] as Map)['dataset'] = descriptorJson(
        leaseState: 'REVOKED',
        observedAt: DateTime.utc(2026),
      );
      held.answer(body);
      await held.outcome;

      expect(await h.lockReason(), 'LEASE_REVOKED');
      expect((await h.stored()).keys, ['students/newer']);
    },
  );

  test(
    'BP-OFFLINE-PULL-001: a late revocation is found by a later reader even '
    'when nothing was stored',
    () async {
      final held = await _heldPull(h);
      await leaveTheSchool();
      held.fail(refusal('/sync', 403, _revoked));
      expect(await held.outcome, PullOutcome.fenced);

      expect(await h.lockReason(), _revoked);
      h.fence.activate(partition());
      final requests = h.sent.length;
      expect(await h.pull(tables: ['students']), PullOutcome.locked);
      expect(h.sent.length, requests);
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
