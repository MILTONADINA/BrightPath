// R100: two quick assessment taps could file one assessment's marks under
// another.
//
// selectAssessment() commits `selectedAssessmentId` to state and THEN awaits the
// snapshot load. After the await it only checked `ref.mounted` before assigning
// entries and base versions. So: tap A, tap B, and if B's snapshot resolves
// first while A's resolves last, A's entries and base versions land in state
// while the UI still shows B selected — and Save writes A's numeric marks into
// valid B grade rows.
//
// loadAssessments() had the identical shape against `selectedClassId`.
//
// These tests reproduce the race directly by gating each response on a
// Completer, so resolution order is controlled rather than hoped for.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';

import '../../../helpers/fake_auth_notifier.dart';
import '../../../helpers/fake_secure_storage.dart';

/// Serves `/grades/assessments/list` immediately, but gates every `/grades`
/// base-version read on a Completer keyed by assessment_id so the test decides
/// which snapshot resolves first.
class _GatedApi extends ApiClient {
  _GatedApi() : super(storage: FakeSecureStorage());

  final Map<String, Completer<void>> gates = {};

  /// Every individual /grades request in arrival order — two in-flight loads
  /// for the SAME assessment need SEPARATE completers, which a single
  /// id-keyed map cannot express.
  final List<({String id, Completer<void> gate})> requests = [];
  final Map<String, Completer<void>> classGates = {};
  final List<String> requested = [];

  Response<T> _ok<T>(String path, dynamic body) => Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: body as T,
      );

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (path == '/grades/assessments/list') {
      final cls = queryParameters?['class_id'] as String? ?? '?';
      requested.add('assessments:$cls');
      // Gated too, so the class-switch race can be driven deterministically.
      final gate = classGates[cls];
      if (gate != null) await gate.future;
      return _ok<T>(path, {
        'success': true,
        'data': [
          {'id': '$cls-A', 'name': 'Assessment A', 'max_marks': 100},
          {'id': '$cls-B', 'name': 'Assessment B', 'max_marks': 100},
        ],
        'meta': {'page': 1, 'limit': 100, 'total': 2, 'hasMore': false},
      });
    }
    if (path == '/grades') {
      final id = queryParameters?['assessmentId'] as String? ?? '?';
      requested.add(id);
      final own = Completer<void>();
      final ordinal = requests.length;
      requests.add((id: id, gate: own));
      gates.putIfAbsent(id, () => own);
      await own.future;
      // One existing grade row, tagged with its own assessment so the test can
      // tell WHOSE snapshot was applied.
      return _ok<T>(path, {
        'success': true,
        'data': [
          {
            'id': 'grade-$id',
            'student_id': 'stu-1',
            'assessment_id': id,
            // Ordinal-tagged so two requests for the SAME assessment return
            // DIFFERENT marks — otherwise a stale load applying over a newer
            // one is undetectable and the race test passes vacuously.
            'marks_obtained': 10 + ordinal,
            'updated_at': '2026-08-10T00:00:00Z',
          },
        ],
        'meta': {'page': 1, 'limit': 100, 'total': 1, 'hasMore': false},
      });
    }
    if (path.startsWith('/teacher/assessments/')) {
      return _ok<T>(path, {
        'data': {
          'students': [
            {
              'student_id': 'stu-1',
              'name': 'Ada L',
              'admission_number': 'ADM-1',
              'class_section_id': 'cs-1',
            },
          ],
          'hasMore': false,
          'nextCursor': null,
        },
      });
    }
    if (path == '/students') {
      // The roster MUST be non-empty or `entries` stays empty and every
      // per-entry assertion below passes vacuously — the first version of this
      // test did exactly that and survived the mutation check.
      return _ok<T>(path, {
        'success': true,
        'data': [
          {
            'id': 'stu-1',
            'first_name': 'Ada',
            'last_name': 'L',
            'admission_number': 'ADM-1',
            'class_section_id': 'cs-1',
          },
        ],
        'meta': {'page': 1, 'limit': 100, 'total': 1, 'hasMore': false},
      });
    }
    return _ok<T>(path, {
      'success': true,
      'data': <dynamic>[],
      'meta': {'page': 1, 'limit': 100, 'total': 0, 'hasMore': false},
    });
  }
}

Future<({ProviderContainer container, _GatedApi api})> _ctx() async {
  final api = _GatedApi();
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      appDatabaseProvider.overrideWithValue(db),
      classesDaoProvider.overrideWithValue(db.classesDao),
      isOnlineProvider.overrideWithValue(true),
      authProvider.overrideWith(
        () => FakeAuthNotifier(
          fakeTenantId: 'tenant-1',
          fakeRoles: const ['teacher'],
        ),
      ),
    ],
  );
  container.listen(gradeEntryProvider, (_, __) {}, fireImmediately: true);
  addTearDown(container.dispose);
  return (container: container, api: api);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('a superseded assessment load does not overwrite the current selection',
      () async {
    final ctx = await _ctx();
    final n = ctx.container.read(gradeEntryProvider.notifier);
    await n.loadAssessments('class-1');

    // Tap A, then tap B before A has resolved.
    final aLoad = n.selectAssessment('class-1-A');
    await Future<void>.delayed(Duration.zero);
    final bLoad = n.selectAssessment('class-1-B');
    await Future<void>.delayed(Duration.zero);

    expect(ctx.api.requested, containsAll(<String>['class-1-A', 'class-1-B']));

    // B resolves FIRST, A resolves LAST — the out-of-order case.
    ctx.api.gates['class-1-B']!.complete();
    await bLoad;
    ctx.api.gates['class-1-A']!.complete();
    await aLoad;

    final s = ctx.container.read(gradeEntryProvider);
    expect(s.selectedAssessmentId, 'class-1-B');
    // Guard against a vacuous pass: with no entries the loop below asserts
    // nothing at all.
    expect(s.entries, isNotEmpty, reason: 'roster must have loaded');
    // Ordinal-tagged responses: A is request 0 (marks 10), B is request 1
    // (marks 11). Pre-fix, A's stale snapshot landed while the UI showed B, so
    // Save wrote A's marks into B's rows.
    for (final e in s.entries) {
      expect(
        e.marksObtained,
        11,
        reason: "B's own marks must be shown, never stale A's",
      );
    }
    expect(s.isLoadingStudents, isFalse);
  });

  // R101 REGRESSION: comparing the selection ID was not enough. Tap A, B, A —
  // the FIRST A request is indistinguishable from the THIRD by id, so an older
  // A response resolving last overwrote the newer entries and the teacher's
  // edits. Only a monotonic token can tell them apart.
  test('an older load for the SAME assessment cannot overwrite a newer one',
      () async {
    final ctx = await _ctx();
    final n = ctx.container.read(gradeEntryProvider.notifier);
    await n.loadAssessments('class-1');

    final first = n.selectAssessment('class-1-A'); // load 1 (stale)
    await Future<void>.delayed(Duration.zero);
    final second = n.selectAssessment('class-1-B'); // load 2
    await Future<void>.delayed(Duration.zero);
    // Re-select A: SAME id as load 1, but a strictly NEWER request.
    final third = n.selectAssessment('class-1-A'); // load 3 (current)
    await Future<void>.delayed(Duration.zero);

    // Three distinct in-flight requests: A(1), B(2), A(3).
    expect(
      ctx.api.requests.map((r) => r.id).toList(),
      ['class-1-A', 'class-1-B', 'class-1-A'],
    );

    ctx.api.requests[1].gate.complete(); // B resolves
    await second;
    ctx.api.requests[2].gate.complete(); // newest A resolves
    await third;
    final newest = ctx.container.read(gradeEntryProvider).entries;
    expect(newest, isNotEmpty, reason: 'newest load must have applied');
    // request ordinal 2 => marks 12 (the NEWEST A load)
    expect(
      newest.first.marksObtained,
      12,
      reason: 'the newest A load must be the one that applied',
    );

    // The ORIGINAL A request finally resolves LAST — it must be discarded.
    ctx.api.requests[0].gate.complete();
    await first;

    final s = ctx.container.read(gradeEntryProvider);
    expect(s.selectedAssessmentId, 'class-1-A');
    expect(s.entries, isNotEmpty, reason: 'guard against a vacuous pass');
    // Ordinal 0 => marks 10. If the STALE first load re-applied, we would see
    // 10 here instead of the newest load's 12.
    expect(
      s.entries.first.marksObtained,
      12,
      reason: 'a stale same-id load must not overwrite the newer one',
    );
    expect(s.isLoadingStudents, isFalse);
  });

  // ---- PRESERVATION TESTS (R101 protocol) --------------------------------
  // The token must discard ONLY superseded loads. These prove it does not
  // block the legitimate paths — an over-strict guard fails them.
  test('PRESERVATION: a single uncontested selection still applies', () async {
    final ctx = await _ctx();
    final n = ctx.container.read(gradeEntryProvider.notifier);
    await n.loadAssessments('class-1');

    final only = n.selectAssessment('class-1-B');
    await Future<void>.delayed(Duration.zero);
    ctx.api.gates['class-1-B']!.complete();
    await only;

    final s = ctx.container.read(gradeEntryProvider);
    expect(s.selectedAssessmentId, 'class-1-B');
    expect(s.entries, isNotEmpty, reason: 'the only load must apply');
    expect(s.isLoadingStudents, isFalse);
  });

  test('PRESERVATION: re-selecting the same assessment twice still applies',
      () async {
    final ctx = await _ctx();
    final n = ctx.container.read(gradeEntryProvider.notifier);
    await n.loadAssessments('class-1');

    final one = n.selectAssessment('class-1-B');
    await Future<void>.delayed(Duration.zero);
    ctx.api.gates['class-1-B']!.complete();
    await one;
    ctx.api.gates.remove('class-1-B');

    final two = n.selectAssessment('class-1-B');
    await Future<void>.delayed(Duration.zero);
    ctx.api.gates['class-1-B']!.complete();
    await two;

    final s = ctx.container.read(gradeEntryProvider);
    expect(
      s.entries,
      isNotEmpty,
      reason: 'a legitimate repeat selection must still load',
    );
  });

  test('PRESERVATION: a sequential class load still publishes its assessments',
      () async {
    final ctx = await _ctx();
    final n = ctx.container.read(gradeEntryProvider.notifier);
    await n.loadAssessments('class-1');
    await n.loadAssessments('class-2');

    final s = ctx.container.read(gradeEntryProvider);
    expect(s.selectedClassId, 'class-2');
    expect(
      s.assessments,
      isNotEmpty,
      reason: 'sequential loads are not superseded and must apply',
    );
  });

  test('a superseded class load does not publish the old class assessments',
      () async {
    final ctx = await _ctx();
    final n = ctx.container.read(gradeEntryProvider.notifier);
    ctx.api.classGates['class-1'] = Completer<void>();
    ctx.api.classGates['class-2'] = Completer<void>();

    final first = n.loadAssessments('class-1');
    await Future<void>.delayed(Duration.zero);
    final second = n.loadAssessments('class-2');
    await Future<void>.delayed(Duration.zero);

    // class-2 resolves FIRST, class-1 LAST.
    ctx.api.classGates['class-2']!.complete();
    await second;
    ctx.api.classGates['class-1']!.complete();
    await first;

    final s = ctx.container.read(gradeEntryProvider);
    expect(s.selectedClassId, 'class-2');
    expect(s.assessments, isNotEmpty, reason: 'guard against a vacuous pass');
    // Pre-fix, class-1's stale list landed under class-2.
    for (final a in s.assessments) {
      expect(
        a.id,
        startsWith('class-2-'),
        reason: "class-1's assessments must never appear under class-2",
      );
    }
  });
}
