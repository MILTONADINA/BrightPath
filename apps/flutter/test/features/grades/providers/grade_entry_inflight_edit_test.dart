// F0019 REGRESSION: editing a grade while its save was in flight silently
// cleared the newer edit.
//
// The StudentGradeRow inputs stay enabled for the whole save (only the Save
// button is disabled by isSaving), so a teacher can change a mark AFTER the
// request has already transmitted the old value. _finishGradeSave then did
//
//     final remainingDirty = {...dirtyStudentIds}..removeAll(accepted);
//
// with no comparison against what was actually sent. updateMarks had re-added
// that student to dirtyStudentIds, and the successful response removed it
// again — so the UI showed the newer value, the next Save excluded it, and the
// edit vanished on reload while the teacher had been told the save succeeded.
//
// Every response here is gated on a Completer so "the request has sent the old
// value" is a deterministic point in the test, not a hoped-for interleaving.

import 'dart:async';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/models/grade_scale.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../core/offline/sync_service_test_helpers.dart';
import '../../../helpers/fake_auth_notifier.dart';
import '../../../core/offline/intent/intent_test_support.dart'
    show AdmittingCaptureLease, FakeSealer, gateAll;
import '../../../helpers/fake_secure_storage.dart';

const _kStu1 = '11111111-1111-4111-8111-111111111111';
const _kStu2 = '22222222-2222-4222-8222-222222222222';
const _kSubj = '33333333-3333-4333-8333-333333333333';
const _kTerm = '44444444-4444-4444-8444-444444444444';
const _kSec1 = '55555555-5555-4555-8555-555555555555';
const _kSec2 = '66666666-6666-4666-8666-666666666666';
const _kAssess = '77777777-7777-4777-8777-777777777777';
const _kClass = '88888888-8888-4888-8888-888888888888';

/// Fake ApiClient holding an in-memory server grade table, with every typed
/// grade intent batch gated so the test controls exactly when the response
/// comes back.
class _GatedTransport implements IntentTransport {
  _GatedTransport(this._api);
  final _GatedGradeApi _api;

  @override
  Future<IntentBatchReply> submitBatch(
    IntentPartition partition,
    List<OperationIntent> intents,
  ) =>
      _api.receiveIntents(intents);

  @override
  Future<IntentStatusAnswer> status(IntentPartition partition, String id) async =>
      const IntentStatusUnreadable();
}

class _GatedGradeApi extends ApiClient {
  _GatedGradeApi() : super(storage: FakeSecureStorage());

  final Map<String, dynamic> getResponses = {};
  final List<Map<String, dynamic>> posts = [];

  /// Completed by the fake once a write has been received (i.e. the old value
  /// is already on the wire); the test then holds the response with [gate].
  Completer<void> received = Completer<void>();
  Completer<void>? gate;
  int _version = 0;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async =>
      Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: getResponses[path] as T?,
      );

  /// The server side of a batch of typed `grades.upsert` intents (feature
  /// 57): the old value is on the wire as soon as this is called, and the
  /// answer is held until [gate] opens.
  Future<IntentBatchReply> receiveIntents(List<OperationIntent> intents) async {
    for (final intent in intents) {
      posts.add({
        'path': 'grades.upsert',
        'student_id': intent.payload['student_id'],
        'marks_obtained': intent.payload['marks_obtained'],
        'base_version': intent.baseVersion,
      });
    }
    if (!received.isCompleted) received.complete();
    await gate?.future;
    for (final intent in intents) {
      commit(
        studentId: intent.payload['student_id']! as String,
        marks: intent.payload['marks_obtained']! as num,
        remarks: intent.payload['remarks'] as String?,
      );
    }
    return IntentBatchDelivered([
      for (final intent in intents)
        IntentItemOutcome(intent.intentId, IntentState.committed),
    ]);
  }

  void commit({
    required String studentId,
    required num marks,
    String? remarks,
  }) {
    final rows = _rows()
      ..removeWhere((row) => row['student_id'] == studentId)
      ..add({
        'student_id': studentId,
        'marks_obtained': marks.toString(),
        'remarks': remarks,
        'updated_at':
            '2026-08-15T09:00:${(++_version).toString().padLeft(2, '0')}.000Z',
      });
    getResponses['/grades'] = {
      'data': rows,
      'meta': {'hasMore': false},
    };
  }

  num? serverMarksFor(String studentId) {
    for (final row in _rows()) {
      if (row['student_id'] == studentId) {
        return num.tryParse(row['marks_obtained'].toString());
      }
    }
    return null;
  }

  String? serverRemarksFor(String studentId) {
    for (final row in _rows()) {
      if (row['student_id'] == studentId) return row['remarks'] as String?;
    }
    return null;
  }

  List<Map<String, dynamic>> _rows() {
    final data = getResponses['/grades'] is Map
        ? (getResponses['/grades'] as Map)['data']
        : null;
    if (data is! List) return [];
    return [
      for (final row in data)
        if (row is Map) Map<String, dynamic>.from(row),
    ];
  }
}

Map<String, dynamic> _rosterStudent(String studentId, String sectionId) => {
      'id': studentId,
      'first_name': 'Student',
      'last_name': studentId.substring(0, 4),
      'student_enrollments': [
        {
          'id': 'enrollment-$studentId',
          'term_id': _kTerm,
          'class_sections': {
            'id': sectionId,
            'classes': {'id': _kClass, 'name': 'Grade 5'},
          },
        },
      ],
    };

/// The real body of `GET /grading/scale`: GradesGradingScaleService.getScale
/// returns a bare `GradeScaleBand[]` (never null), which the global
/// ResponseInterceptor wraps as `{success: true, data: [...]}`. Serving the
/// tenant's ladder is what lets the save carry an explicit `letter_grade`.
final Map<String, dynamic> _gradingScaleResponse = {
  'success': true,
  'data': [for (final band in defaultGradeScaleBands) band.toJson()],
  'meta': {'total': defaultGradeScaleBands.length},
};

Future<({ProviderContainer container, _GatedGradeApi api})> _seed() async {
  final api = _GatedGradeApi();
  api.getResponses['/grading/scale/effective'] = _gradingScaleResponse;
  api.getResponses['/grades/assessments/list'] = [
    {
      'id': _kAssess,
      'name': 'Midterm',
      'max_marks': 100,
      'subject_id': _kSubj,
      'term_id': _kTerm,
      'class_section_id': _kClass,
    },
  ];
  api.getResponses['/students'] = [
    _rosterStudent(_kStu1, _kSec1),
    _rosterStudent(_kStu2, _kSec2),
  ];
  api.getResponses['/teacher/assessments/$_kAssess/roster'] = {
    'data': {
      'students': [
        {
          'student_id': _kStu1,
          'name': 'Student ${_kStu1.substring(0, 4)}',
          'class_section_id': _kSec1,
        },
        {
          'student_id': _kStu2,
          'name': 'Student ${_kStu2.substring(0, 4)}',
          'class_section_id': _kSec2,
        },
      ],
      'hasMore': false,
      'nextCursor': null,
    },
  };
  // Both rows already exist server-side, so the save takes the version-aware
  // path a real teacher hits when correcting a previously entered mark.
  api
    ..commit(studentId: _kStu1, marks: 70)
    ..commit(studentId: _kStu2, marks: 60);

  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      appDatabaseProvider.overrideWithValue(db),
      classesDaoProvider.overrideWithValue(db.classesDao),
      isOnlineProvider.overrideWithValue(true),
      syncQueueProvider.overrideWithValue(queue),
      authProvider.overrideWith(
        () => FakeAuthNotifier(
          fakeTenantId: 'tenant-1',
          fakeRoles: const ['teacher'],
          fakeUserId: 'teacher-1',
          fakeOrganizationId: 'school-1',
        ),
      ),
      intentReleaseGateProvider.overrideWithValue(gateAll),
      intentCaptureLeaseProvider.overrideWithValue(AdmittingCaptureLease()),
      intentPayloadSealerProvider.overrideWithValue(FakeSealer()),
      intentTransportProvider.overrideWithValue(_GatedTransport(api)),
    ],
  );
  addTearDown(container.dispose);
  container.listen(gradeEntryProvider, (_, __) {}, fireImmediately: true);

  final notifier = container.read(gradeEntryProvider.notifier);
  await notifier.loadAssessments(_kClass);
  await notifier.selectAssessment(_kAssess);
  return (container: container, api: api);
}

GradeEntryNotifier _notifier(ProviderContainer c) =>
    c.read(gradeEntryProvider.notifier);
GradeEntryState _state(ProviderContainer c) => c.read(gradeEntryProvider);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('a mark edited while its save is in flight stays unsaved and dirty',
      () async {
    final ctx = await _seed();
    final notifier = _notifier(ctx.container);
    expect(
      _state(ctx.container).entries,
      hasLength(2),
      reason: 'guard against a vacuous roster',
    );

    notifier.updateMarks(_kStu1, 75);
    expect(_state(ctx.container).dirtyStudentIds, contains(_kStu1));

    ctx.api.gate = Completer<void>();
    final save = notifier.saveGrades();
    // The request now holds the pre-edit value 75.
    await ctx.api.received.future;
    expect(ctx.api.posts, hasLength(1));
    expect(ctx.api.posts.single['marks_obtained'], 75);

    // The teacher corrects the mark while the response is still outstanding.
    notifier.updateMarks(_kStu1, 88);
    ctx.api.gate!.complete();
    expect(await save, isTrue);

    final state = _state(ctx.container);
    expect(
      state.entries.first.marksObtained,
      88,
      reason: 'the teacher still sees the newer value',
    );
    expect(
      ctx.api.serverMarksFor(_kStu1),
      75,
      reason: 'only the pre-edit value ever reached the server',
    );
    expect(
      state.dirtyStudentIds,
      contains(_kStu1),
      reason: 'the newer edit was never sent, so the row is still unsaved',
    );
  });

  test('the surviving dirty flag makes the next save carry the newer mark',
      () async {
    final ctx = await _seed();
    final notifier = _notifier(ctx.container);

    notifier.updateMarks(_kStu1, 75);
    ctx.api.gate = Completer<void>();
    final save = notifier.saveGrades();
    await ctx.api.received.future;
    notifier.updateMarks(_kStu1, 88);
    ctx.api.gate!.complete();
    expect(await save, isTrue);

    // Second save: no gate, and the base version refreshed after the first.
    ctx.api.received = Completer<void>();
    expect(await notifier.saveGrades(), isTrue);

    expect(
      ctx.api.serverMarksFor(_kStu1),
      88,
      reason: 'the correction the teacher made mid-save must reach the '
          'server on the next save',
    );
    expect(
      _state(ctx.container).dirtyStudentIds,
      isEmpty,
      reason: 'nothing changed during the second save, so it is clean',
    );
  });

  test('remarks edited while the save is in flight also stay dirty', () async {
    final ctx = await _seed();
    final notifier = _notifier(ctx.container);

    notifier.updateMarks(_kStu1, 75);
    ctx.api.gate = Completer<void>();
    final save = notifier.saveGrades();
    await ctx.api.received.future;
    notifier.updateRemarks(_kStu1, 'typed-after-send');
    ctx.api.gate!.complete();
    expect(await save, isTrue);

    expect(
      ctx.api.serverRemarksFor(_kStu1),
      isNull,
      reason: 'the remark was typed after the request left',
    );
    expect(_state(ctx.container).dirtyStudentIds, contains(_kStu1));
  });

  test('PRESERVATION: an uncontested save clears the dirty flag', () async {
    final ctx = await _seed();
    final notifier = _notifier(ctx.container);
    expect(
      _state(ctx.container).entries,
      hasLength(2),
      reason: 'guard against a vacuous roster',
    );

    notifier.updateMarks(_kStu1, 75);
    expect(await notifier.saveGrades(), isTrue);

    final state = _state(ctx.container);
    expect(ctx.api.serverMarksFor(_kStu1), 75);
    expect(
      state.dirtyStudentIds,
      isEmpty,
      reason: 'nothing was edited mid-flight, so nothing stays unsaved',
    );
    expect(state.error, isNull);
    expect(state.isSaving, isFalse);
  });

  test('PRESERVATION: only the row edited mid-flight stays dirty', () async {
    final ctx = await _seed();
    final notifier = _notifier(ctx.container);

    notifier.updateMarks(_kStu1, 75);
    notifier.updateMarks(_kStu2, 65);
    expect(_state(ctx.container).dirtyStudentIds, {_kStu1, _kStu2});

    ctx.api.gate = Completer<void>();
    final save = notifier.saveGrades();
    await ctx.api.received.future;
    notifier.updateMarks(_kStu2, 99);
    ctx.api.gate!.complete();
    expect(await save, isTrue);

    expect(
      _state(ctx.container).dirtyStudentIds,
      {_kStu2},
      reason: 'the untouched row is saved and must not stay dirty forever',
    );
    expect(ctx.api.serverMarksFor(_kStu1), 75);
  });

  test('PRESERVATION: re-entering the identical value clears the flag',
      () async {
    // Setting a field back to what was sent is not an unsaved change.
    final ctx = await _seed();
    final notifier = _notifier(ctx.container);

    notifier.updateMarks(_kStu1, 75);
    ctx.api.gate = Completer<void>();
    final save = notifier.saveGrades();
    await ctx.api.received.future;
    notifier.updateMarks(_kStu1, 75);
    ctx.api.gate!.complete();
    expect(await save, isTrue);

    expect(_state(ctx.container).dirtyStudentIds, isEmpty);
  });
}
