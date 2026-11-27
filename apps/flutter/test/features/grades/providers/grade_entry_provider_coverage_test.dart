// test/features/grades/providers/grade_entry_provider_coverage_test.dart
//
// Coverage-focused tests for GradeEntryNotifier (the Riverpod Notifier in
// lib/features/grades/providers/grade_entry_provider.dart) and the
// gradeClassesProvider FutureProvider.
//
// The sibling tests (grade_entry_provider_workflow_test.dart and
// grade_entry_provider_update_marks_test.dart) exercise the *model* logic in
// isolation. This file drives the real Notifier end-to-end through a
// ProviderContainer so the Notifier's own branches are covered:
//   - loadAssessments  (List payload / {data: []} payload / neither / error)
//   - loadStudents     (List payload / {data: []} payload / error)
//   - selectAssessment (found+load / missing assessment / no class selected)
//   - updateMarks      (match recalculates grade / no-match no-op)
//   - updateRemarks    (match updates / no-match no-op)
//   - saveGrades       (no selection / no filled entries / online success /
//                       online failure / offline queue)
//   - gradeClassesProvider (List / {data: []} / neither)
//
// All providers that would otherwise touch the network, secure storage, or
// Supabase are overridden with in-memory fakes:
//   - apiClientProvider → a fake ApiClient (super(storage: FakeSecureStorage))
//   - isOnlineProvider  → a fixed boolean
//   - syncQueueProvider → a real SyncQueueManager backed by FakeSecureStorage
//   - authProvider      → a fake AuthNotifier returning a fixed AuthState
//                         (so build() never calls Supabase.instance)

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/intent/intent_partition.dart';
import 'package:brightpath/core/offline/intent/intent_providers.dart';
import 'package:brightpath/core/offline/intent/intent_record.dart';
import 'package:brightpath/core/offline/intent/intent_transport.dart';
import 'package:brightpath/core/offline/intent/intent_wire_results.dart';
import 'package:brightpath/offline/offline_copy.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/models/grade_scale.dart';
import 'package:brightpath/features/grades/data/grade_scale_cache.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';

import '../../../core/offline/intent/intent_test_support.dart'
    show AdmittingCaptureLease, FakeSealer, FakeTransport, gateAll;
import '../../../core/offline/sync_service_test_helpers.dart';
import '../../../helpers/fake_auth_notifier.dart';
import '../../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Server fixtures
// ---------------------------------------------------------------------------

/// The real body of `GET /grading/scale`.
///
/// backend/src/grades/grades-grading-scale.controller.ts routes it to
/// GradesGradingScaleService.getScale, which returns a bare `GradeScaleBand[]`
/// (`Array.isArray(ranges) ? ranges : []` — never null), and
/// backend/src/common/interceptors/response.interceptor.ts wraps every array
/// result as `{success: true, data: [...], meta: {...}}`. A null body is a
/// shape this endpoint has never sent, so the fake must not model one.
final Map<String, dynamic> kGradingScaleResponse = {
  'success': true,
  'data': [for (final band in defaultGradeScaleBands) band.toJson()],
  'meta': {'total': defaultGradeScaleBands.length},
};

/// The real body of `GET /grades`.
///
/// backend/src/grades/grades-read.controller.ts `findAll` returns the service's
/// `{data, meta}` page, and the ResponseInterceptor wraps that object again —
/// so rows live at `body.data.data`. An assessment nobody has graded yet
/// answers with an EMPTY page, never a null body.
Map<String, dynamic> kGradesPage(List<Map<String, dynamic>> rows) => {
      'success': true,
      'data': {
        'data': rows,
        'meta': {
          'total': rows.length,
          'page': 1,
          'limit': 100,
          'hasMore': false,
        },
      },
    };

// ---------------------------------------------------------------------------
// Fakes
// ---------------------------------------------------------------------------

/// Fake ApiClient that returns canned responses keyed by request path, and
/// records every POST. Subclasses ApiClient with FakeSecureStorage so no
/// platform channel or real network is ever touched.
class _FakeApiClient extends ApiClient {
  _FakeApiClient() : super(storage: FakeSecureStorage());

  /// Path-substring → response data for GET requests.
  final Map<String, dynamic> getResponses = {};
  final Map<int, dynamic> studentPageResponses = {};
  final List<({String path, Map<String, dynamic>? query})> getCalls = [];

  /// When a GET path substring is present here, the GET throws instead.
  final Set<String> throwGetPaths = {};

  /// Recorded POSTs.
  final List<({String path, dynamic data})> posts = [];

  /// Typed `grades.upsert` intents the server received (feature 57): a
  /// correction of an existing grade row travels as an intent, not a POST.
  final List<Map<String, Object?>> intents = [];
  bool postThrows = false;
  String? rejectStaleGradeBase;
  Completer<void>? bulkGate;
  final bulkStarted = Completer<void>();
  int _serverVersion = 0;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getCalls.add((path: path, query: queryParameters));
    if (throwGetPaths.contains(path)) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'boom',
      );
    }
    final page = queryParameters?['page'] ?? 1;
    final data = path.startsWith('/teacher/assessments/')
        ? _assessmentRoster(path)
        : path == '/students' &&
                page is int &&
                studentPageResponses.containsKey(page)
            ? studentPageResponses[page]
            : getResponses[path];
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T?,
    );
  }

  Map<String, dynamic> _assessmentRoster(String path) {
    final assessmentId = path.split('/')[3];
    final assessments = _rows(getResponses['/grades/assessments/list']);
    final assessment = assessments.where((row) => row['id'] == assessmentId);
    final termId = assessment.isEmpty ? null : assessment.first['term_id'];
    final students = _rows(getResponses['/students']);
    return {
      'data': {
        'students': [
          for (final student in students)
            {
              ...student,
              'student_id': student['student_id'] ?? student['id'],
              'class_section_id':
                  student['class_section_id'] ?? _sectionId(student, termId),
            },
        ],
        'hasMore': false,
        'nextCursor': null,
      },
    };
  }

  List<Map<String, dynamic>> _rows(dynamic body) {
    dynamic rows = body;
    if (rows is Map) rows = rows['data'];
    if (rows is Map) rows = rows['data'];
    if (rows is! List) return const [];
    return [
      for (final row in rows)
        if (row is Map) Map<String, dynamic>.from(row),
    ];
  }

  String? _sectionId(Map<String, dynamic> student, Object? termId) {
    final enrollments = student['student_enrollments'];
    if (enrollments is! List) return null;
    final matching = enrollments.whereType<Map<String, dynamic>>().where(
          (row) => termId == null || row['term_id'] == termId,
        );
    if (matching.isEmpty) return null;
    final section = matching.first['class_sections'];
    return section is Map ? section['id']?.toString() : null;
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    if (path == '/sync/record/grades' &&
        data is Map &&
        data['_base_updated_at'] == rejectStaleGradeBase) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        response: Response<void>(
          requestOptions: RequestOptions(path: path),
          statusCode: 409,
        ),
        type: DioExceptionType.badResponse,
      );
    }
    if (postThrows) {
      // R9-22: GradeSaveService now only falls back to offline on a genuine
      // connectivity drop (a 4xx/5xx badResponse surfaces as a real failure),
      // so model the "falls back to offline" path with a connectionError.
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
        message: 'network down',
      );
    }
    if (path == '/sync/record/grades' && data is Map) {
      _commitGrade(
        studentId: data['student_id'] as String,
        marks: data['marks_obtained'] as num,
        remarks: data['remarks'] as String?,
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<void>> bulkUpsertGrades(List<CreateGradeDto> grades) async {
    const path = '/grades/bulk-upsert';
    posts.add((path: path, data: grades));
    if (!bulkStarted.isCompleted) bulkStarted.complete();
    await bulkGate?.future;
    if (postThrows) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
        message: 'network down',
      );
    }
    for (final grade in grades) {
      _commitGrade(
        studentId: grade.studentId,
        marks: grade.marksObtained,
        remarks: grade.remarks,
      );
    }
    return Response<void>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }

  /// Server side of one typed grade intent: a stale base version is a
  /// conflict that is never overwritten; otherwise the row is committed.
  IntentItemOutcome applyGradeIntent(OperationIntent intent) {
    intents.add(intent.toWire());
    if (intent.baseVersion == rejectStaleGradeBase) {
      return IntentItemOutcome(
        intent.intentId,
        IntentState.conflicted,
        'SYNC.BASE_VERSION.STALE',
      );
    }
    final payload = intent.payload;
    _commitGrade(
      studentId: payload['student_id']! as String,
      marks: payload['marks_obtained']! as num,
      remarks: payload['remarks'] as String?,
    );
    return IntentItemOutcome(intent.intentId, IntentState.committed);
  }

  String? serverVersionFor(String studentId) {
    for (final row in _gradeRows()) {
      if (row['student_id'] == studentId) return row['updated_at'] as String?;
    }
    return null;
  }

  num? serverMarksFor(String studentId) {
    for (final row in _gradeRows()) {
      if (row['student_id'] == studentId) {
        return num.tryParse(row['marks_obtained'].toString());
      }
    }
    return null;
  }

  void correctGradeExternally(String studentId, num marks) {
    _commitGrade(studentId: studentId, marks: marks, remarks: 'external');
  }

  void _commitGrade({
    required String studentId,
    required num marks,
    required String? remarks,
  }) {
    final rows = _gradeRows()
      ..removeWhere((row) => row['student_id'] == studentId)
      ..add({
        'student_id': studentId,
        'marks_obtained': marks.toString(),
        'remarks': remarks,
        'updated_at':
            '2026-08-14T12:00:${(++_serverVersion).toString().padLeft(2, '0')}.000Z',
      });
    getResponses['/grades'] = kGradesPage(rows);
  }

  List<Map<String, dynamic>> _gradeRows() {
    final response = getResponses['/grades'];
    final page = response is Map ? response['data'] : null;
    final data = page is Map ? page['data'] : page;
    if (data is! List) return [];
    return [
      for (final row in data)
        if (row is Map) Map<String, dynamic>.from(row),
    ];
  }
}

/// Fake AuthNotifier returning a fixed AuthState so build() never reaches
/// Supabase.instance. GradeEntryNotifier.build() reads
/// `ref.read(authProvider).tenantId`.
class _FakeAuthNotifier extends FakeAuthNotifier {
  _FakeAuthNotifier(String? tenantId)
      : super(
          fakeTenantId: tenantId,
          fakeRoles: const ['teacher'],
          fakeUserId: 'grade-entry-test-user',
        );

  @override
  AuthState build() => super.build().copyWith(organizationId: 'school-1');

  void switchUser(String userId) {
    state = state.copyWith(
      user: User(
        id: userId,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-08-14T00:00:00Z',
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Container factory
// ---------------------------------------------------------------------------

Future<
    ({
      ProviderContainer container,
      _FakeApiClient api,
      SyncQueueManager queue
    })> _makeContainer({
  bool isOnline = true,
  String? tenantId = 'tenant-1',
}) async {
  final api = _FakeApiClient();
  api.getResponses['/grading/scale/effective'] = kGradingScaleResponse;
  // No grade has been recorded for the assessment under test unless a case
  // seeds one: the server answers with an empty page, not a null body.
  api.getResponses['/grades'] = kGradesPage(const []);
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  if (tenantId != null) {
    await GradeScaleCache(
      db.gradesDao,
      tenantId: tenantId,
      userId: 'grade-entry-test-user',
      organizationId: 'school-1',
    ).write(defaultGradeScaleBands);
  }

  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      appDatabaseProvider.overrideWithValue(db),
      classesDaoProvider.overrideWithValue(db.classesDao),
      isOnlineProvider.overrideWithValue(isOnline),
      syncQueueProvider.overrideWithValue(queue),
      authProvider.overrideWith(() => _FakeAuthNotifier(tenantId)),
      // Versioned grade corrections are typed intents (feature 57).
      intentReleaseGateProvider.overrideWithValue(gateAll),
      intentCaptureLeaseProvider.overrideWithValue(AdmittingCaptureLease()),
      intentPayloadSealerProvider.overrideWithValue(FakeSealer()),
      intentTransportProvider.overrideWithValue(
        FakeTransport(
          onBatch: (intents) => IntentBatchDelivered([
            for (final intent in intents) api.applyGradeIntent(intent),
          ]),
        ),
      ),
    ],
  );
  // The real screen watches this auto-dispose provider while async saves run.
  // Keep the test subject live for state assertions across queue I/O as well.
  container.listen(gradeEntryProvider, (_, __) {}, fireImmediately: true);
  return (container: container, api: api, queue: queue);
}

/// Intents retained on this device for the signed-in teacher.
Future<List<OperationIntent>> _retainedIntents(ProviderContainer c) async {
  final snapshot = await c.read(intentStoreProvider).load(
        IntentPartition.require(
          principalId: 'grade-entry-test-user',
          tenantId: 'tenant-1',
          schoolId: 'school-1',
        ),
      );
  return snapshot.intents;
}

GradeEntryNotifier _notifier(ProviderContainer c) =>
    c.read(gradeEntryProvider.notifier);
GradeEntryState _state(ProviderContainer c) => c.read(gradeEntryProvider);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  // -------------------------------------------------------------------------
  // build()
  // -------------------------------------------------------------------------
  group('GradeEntryNotifier.build', () {
    test('initial state is empty', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);

      final s = _state(ctx.container);
      expect(s.assessments, isEmpty);
      expect(s.entries, isEmpty);
      expect(s.isLoadingAssessments, isFalse);
      expect(s.isSaving, isFalse);
      expect(s.error, isNull);
      expect(s.selectedClassId, isNull);
      expect(s.selectedAssessmentId, isNull);
      expect(s.savedOffline, isFalse);
    });
  });

  // -------------------------------------------------------------------------
  // loadAssessments
  // -------------------------------------------------------------------------
  group('GradeEntryNotifier.loadAssessments', () {
    test('uses the enriched list route and reads its nested subject relation',
        () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {
          'id': 'a-subject',
          'name': 'Midterm',
          'max_marks': 50,
          'subject_id': 'subject-1',
          'subjects': {'name': 'Mathematics'},
        },
      ];

      await _notifier(ctx.container).loadAssessments('class-1');

      final assessments = _state(ctx.container).assessments;
      expect(assessments, hasLength(1));
      expect(assessments.single.subjectName, 'Mathematics');
      final request = ctx.api.getCalls.singleWhere(
        (call) => call.path == '/grades/assessments/list',
      );
      // R99 made this loader paginate (while-loop until !hasMore) instead of
      // issuing one unbounded call, so the request now carries page/limit.
      // `limit` is the PAGE SIZE, not a ceiling — asserting it here keeps the
      // distinction explicit, because a silent cap at 100 was the original
      // defect and a future edit that drops the loop must fail this test.
      expect(request.query, {'class_id': 'class-1', 'page': 1, 'limit': 100});
    });

    test('parses a bare List payload', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {'id': 'a1', 'name': 'Midterm', 'max_marks': 50, 'type': 'exam'},
        {'id': 'a2', 'name': 'Quiz 1', 'max_marks': 20},
      ];

      await _notifier(ctx.container).loadAssessments('class-1');

      final s = _state(ctx.container);
      expect(s.isLoadingAssessments, isFalse);
      expect(s.error, isNull);
      expect(s.selectedClassId, 'class-1');
      expect(s.assessments, hasLength(2));
      expect(s.assessments.first.id, 'a1');
      expect(s.assessments.first.maxMarks, 50);
      expect(s.assessments[1].maxMarks, 20);
    });

    test('parses a {data: [...]} wrapped payload', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = {
        'data': [
          {'id': 'a9', 'name': 'Final', 'max_marks': 100},
        ],
      };

      await _notifier(ctx.container).loadAssessments('class-9');

      final s = _state(ctx.container);
      expect(s.assessments, hasLength(1));
      expect(s.assessments.single.id, 'a9');
      expect(s.selectedClassId, 'class-9');
    });

    test('sets error for an unexpected assessment payload shape', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      // A malformed response is not evidence that the class has no assessments.
      ctx.api.getResponses['/grades/assessments/list'] = {'unexpected': true};

      await _notifier(ctx.container).loadAssessments('class-x');

      final s = _state(ctx.container);
      expect(s.assessments, isEmpty);
      expect(s.error, 'Failed to load assessments');
      expect(s.isLoadingAssessments, isFalse);
    });

    test('sets error when the GET throws', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.throwGetPaths.add('/grades/assessments/list');

      await _notifier(ctx.container).loadAssessments('class-err');

      final s = _state(ctx.container);
      expect(s.error, 'Failed to load assessments');
      expect(s.isLoadingAssessments, isFalse);
      expect(s.assessments, isEmpty);
      // selectedClassId is still set from the optimistic copyWith.
      expect(s.selectedClassId, 'class-err');
    });
  });

  // -------------------------------------------------------------------------
  // loadStudents
  // -------------------------------------------------------------------------
  group('GradeEntryNotifier.loadStudents', () {
    test('parses a bare List payload and seeds entries with maxMarks',
        () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice', 'admission_number': 'A1'},
        {'id': 's2', 'name': 'Bob'},
      ];

      await _notifier(ctx.container).loadStudents('class-1', 40);

      final s = _state(ctx.container);
      expect(s.isLoadingStudents, isFalse);
      expect(s.entries, hasLength(2));
      expect(s.entries.first.studentId, 's1');
      expect(s.entries.first.maxMarks, 40);
      expect(s.entries[1].studentId, 's2');
      expect(s.entries[1].studentName, 'Bob');
    });

    test('parses a {data: [...]} wrapped payload', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/students'] = {
        'data': [
          {'student_id': 's7', 'student_name': 'Carol'},
        ],
      };

      await _notifier(ctx.container).loadStudents('class-7', 25);

      final s = _state(ctx.container);
      expect(s.entries, hasLength(1));
      expect(s.entries.single.studentId, 's7');
      expect(s.entries.single.maxMarks, 25);
    });

    test('loads every roster page when a class has more than 100 students',
        () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.studentPageResponses[1] = {
        'success': true,
        'data': {
          'data': [
            for (var i = 0; i < 100; i++)
              {'id': 'student-$i', 'first_name': 'Learner', 'last_name': '$i'},
          ],
          'meta': {'page': 1, 'limit': 100, 'total': 101, 'hasMore': true},
        },
        'meta': {'timestamp': '2026-07-29T10:00:00.000Z'},
      };
      ctx.api.studentPageResponses[2] = {
        'success': true,
        'data': {
          'data': [
            {'id': 'student-100', 'first_name': 'Learner', 'last_name': '100'},
          ],
          'meta': {'page': 2, 'limit': 100, 'total': 101, 'hasMore': false},
        },
        'meta': {'timestamp': '2026-07-29T10:00:01.000Z'},
      };

      await _notifier(ctx.container).loadStudents('class-large', 50);

      expect(_state(ctx.container).entries, hasLength(101));
      final studentGets =
          ctx.api.getCalls.where((call) => call.path == '/students').toList();
      expect(studentGets.map((call) => call.query?['page']), [1, 2]);
    });

    test('surfaces an error for an unexpected payload, not an empty class',
        () async {
      // A body that carries no student list is a broken read, NOT a class with
      // no learners. Rendering it as a calm empty roster invited the teacher to
      // save an incomplete class over the real one, so decodeGradeRosterPage
      // throws and loadStudents reports the failure.
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/students'] = 42; // neither List nor Map-with-data

      await _notifier(ctx.container).loadStudents('class-z', 10);

      final s = _state(ctx.container);
      expect(s.entries, isEmpty);
      expect(s.isLoadingStudents, isFalse);
      expect(s.error, 'Failed to load students');
    });

    test('sets error when the GET throws', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.throwGetPaths.add('/students');

      await _notifier(ctx.container).loadStudents('class-1', 100);

      final s = _state(ctx.container);
      expect(s.error, 'Failed to load students');
      expect(s.isLoadingStudents, isFalse);
      expect(s.entries, isEmpty);
    });
  });

  // -------------------------------------------------------------------------
  // selectAssessment
  // -------------------------------------------------------------------------
  group('GradeEntryNotifier.selectAssessment', () {
    test('selecting a known assessment loads its students with its maxMarks',
        () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {'id': 'a1', 'name': 'Midterm', 'max_marks': 30},
      ];
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
      ];

      final n = _notifier(ctx.container);
      await n.loadAssessments('class-1');
      await n.selectAssessment('a1');

      final s = _state(ctx.container);
      expect(s.selectedAssessmentId, 'a1');
      expect(s.entries, hasLength(1));
      // The per-entry maxMarks came from the selected assessment.
      expect(s.entries.single.maxMarks, 30);
    });

    test('selecting an unknown assessment id is a no-op', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {'id': 'a1', 'name': 'Midterm', 'max_marks': 30},
      ];

      final n = _notifier(ctx.container);
      await n.loadAssessments('class-1');
      await n.selectAssessment('does-not-exist');

      final s = _state(ctx.container);
      expect(s.selectedAssessmentId, isNull);
      expect(s.entries, isEmpty);
    });

    test('fails closed when the existing-grade snapshot cannot be completed',
        () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {'id': 'a1', 'name': 'Midterm', 'max_marks': 30},
      ];
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
      ];
      ctx.api.throwGetPaths.add('/grades');

      final n = _notifier(ctx.container);
      await n.loadAssessments('class-1');
      await n.selectAssessment('a1');

      final s = _state(ctx.container);
      expect(s.error, 'Failed to load existing grades');
      expect(s.entries, isEmpty);
      expect(
        ctx.api.getCalls.where((call) => call.path == '/students'),
        isEmpty,
      );
    });

    test('does nothing when no class has been selected', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      // Inject an assessment directly via copyWith path: load with a class then
      // clear is not possible, so instead never set selectedClassId by loading
      // assessments into a state that has an assessment but null class.
      // We exercise the guard by selecting before any loadAssessments call,
      // where assessments is empty → assessment==null guard returns early too.
      await _notifier(ctx.container).selectAssessment('a1');

      final s = _state(ctx.container);
      expect(s.selectedAssessmentId, isNull);
      expect(s.selectedClassId, isNull);
    });
  });

  // -------------------------------------------------------------------------
  // updateMarks
  // -------------------------------------------------------------------------
  group('GradeEntryNotifier.updateMarks', () {
    test('updates marks for a matching student and recalculates grade',
        () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {'id': 'a1', 'name': 'Midterm', 'max_marks': 100},
      ];
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
      ];

      final n = _notifier(ctx.container);
      // The tenant scale is the authority for the letter, so it must be loaded
      // (as the real screen does) before marks are labelled at all.
      await n.loadAssessments('class-1');
      await n.loadStudents('class-1', 100);
      n.updateMarks('s1', 85);

      final entry = _state(ctx.container).entries.single;
      expect(entry.marksObtained, 85);
      expect(entry.letterGrade, 'B'); // 85% → B
    });

    test('clearing marks (null) clears the letter grade', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
      ];

      final n = _notifier(ctx.container);
      await n.loadStudents('class-1', 100);
      n.updateMarks('s1', 90);
      n.updateMarks('s1', null);

      final entry = _state(ctx.container).entries.single;
      expect(entry.marksObtained, isNull);
      expect(entry.letterGrade, isNull);
    });

    test('is a no-op when no student matches', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
      ];

      final n = _notifier(ctx.container);
      await n.loadStudents('class-1', 100);
      n.updateMarks('nobody', 50);

      final entry = _state(ctx.container).entries.single;
      expect(entry.marksObtained, isNull);
    });
  });

  // -------------------------------------------------------------------------
  // updateRemarks
  // -------------------------------------------------------------------------
  group('GradeEntryNotifier.updateRemarks', () {
    test('updates remarks for a matching student', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
      ];

      final n = _notifier(ctx.container);
      await n.loadStudents('class-1', 100);
      n.updateRemarks('s1', 'Great work');

      expect(_state(ctx.container).entries.single.remarks, 'Great work');
    });

    test('is a no-op when no student matches', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
      ];

      final n = _notifier(ctx.container);
      await n.loadStudents('class-1', 100);
      n.updateRemarks('nobody', 'ignored');

      expect(_state(ctx.container).entries.single.remarks, isNull);
    });
  });

  // -------------------------------------------------------------------------
  // saveGrades
  // -------------------------------------------------------------------------
  group('GradeEntryNotifier.saveGrades', () {
    // Real UUIDs — the save service refuses non-UUID FK/student ids before
    // enqueueing (they would 400 on every sync replay: poison ops).
    const kStu1 = '11111111-1111-4111-8111-111111111111';
    const kStu2 = '22222222-2222-4222-8222-222222222222';
    const kSubj = '44444444-4444-4444-8444-444444444444';
    const kSec = '55555555-5555-4555-8555-555555555555';
    const kSec2 = '99999999-9999-4999-8999-999999999999';
    const kTerm = '66666666-6666-4666-8666-666666666666';
    const kTerm2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const kTerm2Sec = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const kAssess = '77777777-7777-4777-8777-777777777777';
    const kClass = '88888888-8888-4888-8888-888888888888';

    Map<String, dynamic> rosterStudent({
      required String studentId,
      required String name,
      required String sectionId,
      String termId = kTerm,
    }) =>
        {
          'id': studentId,
          'first_name': name,
          'last_name': 'Learner',
          'student_enrollments': [
            {
              'id': 'enrollment-$studentId',
              'term_id': termId,
              'class_sections': {
                'id': sectionId,
                'classes': {'id': kClass, 'name': 'Grade 5'},
              },
            },
          ],
        };

    Future<GradeEntryNotifier> seedRealRoster(
      ProviderContainer container,
      _FakeApiClient api,
    ) async {
      // assessments.class_section_id is deliberately the PARENT classes.id.
      api.getResponses['/grades/assessments/list'] = [
        {
          'id': kAssess,
          'name': 'Midterm',
          'max_marks': 100,
          'subject_id': kSubj,
          'term_id': kTerm,
          'class_section_id': kClass,
        },
      ];
      // GET /students returns each genuine section under active enrollments.
      api.getResponses['/students'] = [
        rosterStudent(studentId: kStu1, name: 'Alice', sectionId: kSec),
        rosterStudent(studentId: kStu2, name: 'Bob', sectionId: kSec2),
      ];
      final n = container.read(gradeEntryProvider.notifier);
      await n.loadAssessments(kClass);
      await n.selectAssessment(kAssess);
      n.updateMarks(kStu1, 75);
      n.updateMarks(kStu2, 85);
      return n;
    }

    Future<GradeEntryNotifier> seedSelectionWithMarks(
      ProviderContainer container,
      _FakeApiClient api,
    ) async {
      // A real assessment carries its subject/term plus a misleading
      // class_section_id that is actually the parent classes.id. The genuine
      // section comes from each student's active enrollment below.
      api.getResponses['/grades/assessments/list'] = [
        {
          'id': kAssess,
          'name': 'Midterm',
          'max_marks': 100,
          'subject_id': kSubj,
          'term_id': kTerm,
          'class_section_id': kClass,
        },
      ];
      api.getResponses['/students'] = [
        rosterStudent(studentId: kStu1, name: 'Alice', sectionId: kSec),
        rosterStudent(studentId: kStu2, name: 'Bob', sectionId: kSec2),
      ];
      final n = container.read(gradeEntryProvider.notifier);
      await n.loadAssessments(kClass);
      await n.selectAssessment(kAssess);
      n.updateMarks(kStu1, 75); // only kStu1 has marks → one filled entry
      return n;
    }

    test('returns false when no assessment/class is selected', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);

      final ok = await _notifier(ctx.container).saveGrades();

      expect(ok, isFalse);
      expect(_state(ctx.container).isSaving, isFalse);
      expect(ctx.api.posts, isEmpty);
    });

    test('returns false when no entries have marks', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {'id': 'a1', 'name': 'Midterm', 'max_marks': 100},
      ];
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
      ];
      final n = _notifier(ctx.container);
      await n.loadAssessments('class-1');
      await n.selectAssessment('a1');
      // No updateMarks → no filled entries.

      final ok = await n.saveGrades();

      expect(ok, isFalse);
      expect(ctx.api.posts, isEmpty);
    });

    test('online success POSTs to the bulk-upsert endpoint', () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      await seedSelectionWithMarks(ctx.container, ctx.api);

      final ok = await _notifier(ctx.container).saveGrades();

      expect(ok, isTrue);
      final s = _state(ctx.container);
      expect(s.isSaving, isFalse);
      expect(s.savedOffline, isFalse);
      expect(s.error, isNull);
      expect(ctx.api.posts, hasLength(1));
      expect(ctx.api.posts.single.path, '/grades/bulk-upsert');
      // The backend validates a flat CreateGradeDto[] array. Only the filled
      // entry (s1) should be present, carrying the assessment's FK ids.
      final body = (ctx.api.posts.single.data as List).cast<CreateGradeDto>();
      expect(body, hasLength(1));
      expect(body.single.assessmentId, kAssess);
      // CreateGradeDto.class_id is persisted as grades.class_section_id, so
      // the DTO carries the student's enrolled SECTION id, not the parent.
      expect(body.single.classId, kSec);
      expect(body.single.tenantId, 'tenant-1');
      expect(body.single.studentId, kStu1);
      expect((ctx.queue).pendingCount, 0);
    });

    test('online save sends only the populated row the teacher changed',
        () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {
          'id': kAssess,
          'name': 'Midterm',
          'max_marks': 100,
          'subject_id': kSubj,
          'term_id': kTerm,
          'class_section_id': kClass,
        },
      ];
      ctx.api.getResponses['/grades'] = kGradesPage([
        {
          'student_id': kStu1,
          'marks_obtained': '70.00',
          'updated_at': '2026-08-01T10:00:00.000Z',
        },
        {
          'student_id': kStu2,
          'marks_obtained': '60.00',
          'updated_at': '2026-08-01T10:00:00.000Z',
        },
      ]);
      ctx.api.getResponses['/students'] = [
        rosterStudent(studentId: kStu1, name: 'Alice', sectionId: kSec),
        rosterStudent(studentId: kStu2, name: 'Bob', sectionId: kSec2),
      ];
      final notifier = _notifier(ctx.container);
      await notifier.loadAssessments(kClass);
      await notifier.selectAssessment(kAssess);
      final loaded = _state(ctx.container).entries;
      expect(loaded, hasLength(2));
      expect(loaded.map((entry) => entry.marksObtained), [70, 60]);

      notifier.updateMarks(kStu2, 85);
      expect(await notifier.saveGrades(), isTrue);

      // A correction of an existing row is ONE typed intent carrying the
      // version it was loaded at; the generic /sync/record path is gone.
      expect(ctx.api.posts, isEmpty);
      final sent = ctx.api.intents.single;
      expect(sent['operation_id'], 'grades.upsert');
      expect((sent['payload'] as Map)['student_id'], kStu2);
      expect(sent['base_version'], '2026-08-01T10:00:00.000Z');
      expect(_state(ctx.container).dirtyStudentIds, isEmpty);
    });

    test(
        '[R101 grade base regression] a second existing-grade edit sends the '
        'version accepted by the first save', () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      const t0 = '2026-08-01T10:00:00.000Z';
      ctx.api.getResponses['/grades/assessments/list'] = [
        {
          'id': kAssess,
          'name': 'Midterm',
          'max_marks': 100,
          'subject_id': kSubj,
          'term_id': kTerm,
          'class_section_id': kClass,
        },
      ];
      ctx.api.getResponses['/grades'] = kGradesPage([
        {
          'student_id': kStu1,
          'marks_obtained': '70.00',
          'remarks': 'server-t0',
          'updated_at': t0,
        },
      ]);
      ctx.api.getResponses['/students'] = [
        rosterStudent(studentId: kStu1, name: 'Alice', sectionId: kSec),
      ];
      final notifier = _notifier(ctx.container);
      await notifier.loadAssessments(kClass);
      await notifier.selectAssessment(kAssess);

      notifier.updateMarks(kStu1, 75);
      expect(await notifier.saveGrades(), isTrue);
      final t1 = ctx.api.serverVersionFor(kStu1);
      expect(t1, isNotNull);
      expect(t1, isNot(t0));

      ctx.api.rejectStaleGradeBase = t0;
      notifier.updateMarks(kStu1, 80);
      expect(await notifier.saveGrades(), isTrue);

      expect(ctx.api.posts, isEmpty);
      expect(ctx.api.intents, hasLength(2));
      final second = ctx.api.intents[1];
      final secondPayload = second['payload'] as Map;
      expect(secondPayload['student_id'], kStu1);
      expect(secondPayload['marks_obtained'], 80);
      expect(second['base_version'], t1);
      expect(ctx.api.serverMarksFor(kStu1), 80);
      expect(_state(ctx.container).dirtyStudentIds, isEmpty);
    });

    test(
        '[R101 grade base preservation] a newly created grade becomes '
        'versioned and cannot overwrite a later correction', () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      final notifier = await seedSelectionWithMarks(ctx.container, ctx.api);

      expect(await notifier.saveGrades(), isTrue);
      final t1 = ctx.api.serverVersionFor(kStu1);
      expect(t1, isNotNull);
      expect(ctx.api.posts, hasLength(1));
      expect(ctx.api.posts.single.path, '/grades/bulk-upsert');

      ctx.api.correctGradeExternally(kStu1, 91);
      expect(ctx.api.serverMarksFor(kStu1), 91);
      ctx.api.rejectStaleGradeBase = t1;
      notifier.updateMarks(kStu1, 82);
      expect(await notifier.saveGrades(), isFalse);

      // Only the first (creating) save used bulk-upsert; the correction was a
      // typed intent that the server answered as a conflict.
      expect(ctx.api.posts, hasLength(1));
      final attempted = ctx.api.intents.single;
      expect(attempted['base_version'], t1);
      expect((attempted['payload'] as Map)['marks_obtained'], 82);
      expect(ctx.api.serverMarksFor(kStu1), 91);
      // The rejected correction is retained as a CONFLICTED intent for the
      // conflict screen (feature 57 FR-020); it never overwrote the server.
      expect((await _retainedIntents(ctx.container)).single.state,
          IntentState.conflicted,);
      expect(_state(ctx.container).error, isNotEmpty);
      expect(ctx.queue.pending, isEmpty);
    });

    test(
        '[R101 grade base preservation] an accepted row with no refreshed '
        'version is blocked from a second write', () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      final notifier = await seedSelectionWithMarks(ctx.container, ctx.api);
      ctx.api.throwGetPaths.add('/grades');

      expect(await notifier.saveGrades(), isFalse);
      expect(ctx.api.posts, hasLength(1));
      expect(ctx.api.serverMarksFor(kStu1), 75);
      expect(_state(ctx.container).error, contains('Reload'));

      notifier.updateMarks(kStu1, 79);
      expect(await notifier.saveGrades(), isFalse);
      expect(ctx.api.posts, hasLength(1));
      expect(ctx.api.serverMarksFor(kStu1), 75);
      expect(ctx.queue.all, isEmpty);
    });

    test(
        'stale expected version becomes a conflicted intent, is never '
        'overwritten and never queues', () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      const base = '2026-08-01T10:00:00.000Z';
      ctx.api.rejectStaleGradeBase = base;
      ctx.api.getResponses['/grades/assessments/list'] = [
        {
          'id': kAssess,
          'name': 'Midterm',
          'max_marks': 100,
          'subject_id': kSubj,
          'term_id': kTerm,
          'class_section_id': kClass,
        },
      ];
      ctx.api.getResponses['/grades'] = kGradesPage([
        {
          'student_id': kStu1,
          'marks_obtained': '70.00',
          'updated_at': base,
        },
      ]);
      ctx.api.getResponses['/students'] = [
        rosterStudent(studentId: kStu1, name: 'Alice', sectionId: kSec),
      ];
      final notifier = _notifier(ctx.container);
      await notifier.loadAssessments(kClass);
      await notifier.selectAssessment(kAssess);
      notifier.updateMarks(kStu1, 75);

      expect(await notifier.saveGrades(), isFalse);

      final state = _state(ctx.container);
      expect(state.error, isNotEmpty);
      expect(ctx.api.serverMarksFor(kStu1), 70);
      expect((await _retainedIntents(ctx.container)).single.state,
          IntentState.conflicted,);
      expect(ctx.queue.pending, isEmpty);
    });

    test(
        'online DTO uses each student enrollment section, not assessment class',
        () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      final n = await seedRealRoster(ctx.container, ctx.api);

      expect(await n.saveGrades(), isTrue);

      final body = (ctx.api.posts.single.data as List).cast<CreateGradeDto>();
      expect(
        body.map((dto) => dto.classId),
        [kSec, kSec2],
        reason: 'grades.class_section_id must use each enrolled section',
      );
    });

    test('selected assessment term resolves a repeated student enrollment',
        () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {
          'id': kAssess,
          'name': 'Term 2 exam',
          'max_marks': 100,
          'subject_id': kSubj,
          'term_id': kTerm2,
          'class_section_id': kClass,
        },
      ];
      ctx.api.getResponses['/students'] = [
        {
          'id': kStu1,
          'first_name': 'Alice',
          'last_name': 'Learner',
          'student_enrollments': [
            rosterStudent(
              studentId: kStu1,
              name: 'Alice',
              sectionId: kSec,
            )['student_enrollments'][0],
            rosterStudent(
              studentId: kStu1,
              name: 'Alice',
              sectionId: kTerm2Sec,
              termId: kTerm2,
            )['student_enrollments'][0],
          ],
        },
      ];

      final notifier = _notifier(ctx.container);
      await notifier.loadAssessments(kClass);
      await notifier.selectAssessment(kAssess);
      notifier.updateMarks(kStu1, 82);

      expect(await notifier.saveGrades(), isTrue);
      final body = (ctx.api.posts.single.data as List).cast<CreateGradeDto>();
      expect(body.single.termId, kTerm2);
      expect(
        body.single.classId,
        kTerm2Sec,
        reason: 'the assessment term must disambiguate repeated enrollments',
      );
    });

    test(
        'a connectivity drop mid-save is refused: edits stay dirty and nothing '
        'is queued (feature 39 FR-003)', () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      await seedSelectionWithMarks(ctx.container, ctx.api);
      ctx.api.postThrows = true;

      final ok = await _notifier(ctx.container).saveGrades();

      expect(ok, isFalse);
      final s = _state(ctx.container);
      expect(s.savedOffline, isFalse);
      expect(s.isSaving, isFalse);
      expect(s.error, kExplicitOfflineMessage);
      expect(s.dirtyStudentIds, contains(kStu1));
      // POST attempted once before the refusal; no generic write was queued.
      expect(ctx.api.posts, hasLength(1));
      expect(ctx.queue.pendingCount, 0);
    });

    test(
        '[R101 author regression] a session change during a failing save '
        'queues nothing under either teacher', () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      await seedSelectionWithMarks(ctx.container, ctx.api);
      ctx.api
        ..postThrows = true
        ..bulkGate = Completer<void>();

      final save = _notifier(ctx.container).saveGrades();
      await ctx.api.bulkStarted.future;
      (ctx.container.read(authProvider.notifier) as _FakeAuthNotifier)
          .switchUser('replacement-teacher');
      ctx.api.bulkGate!.complete();

      expect(await save, isFalse);
      expect(ctx.queue.all, isEmpty);
    });

    test('offline save is refused without touching the network or the queue',
        () async {
      final ctx = await _makeContainer(isOnline: false);
      addTearDown(ctx.container.dispose);
      await seedSelectionWithMarks(ctx.container, ctx.api);

      final ok = await _notifier(ctx.container).saveGrades();

      expect(ok, isFalse);
      final s = _state(ctx.container);
      expect(s.savedOffline, isFalse);
      expect(s.isSaving, isFalse);
      expect(s.error, kExplicitOfflineMessage);
      expect(s.dirtyStudentIds, contains(kStu1));
      expect(ctx.api.posts, isEmpty);
      expect(ctx.queue.pendingCount, 0);
    });

    test('an offline save with a real roster is refused for every learner',
        () async {
      final ctx = await _makeContainer(isOnline: false);
      addTearDown(ctx.container.dispose);
      final n = await seedRealRoster(ctx.container, ctx.api);

      expect(await n.saveGrades(), isFalse);

      expect(_state(ctx.container).error, kExplicitOfflineMessage);
      expect(ctx.queue.pending, isEmpty);
    });

    test('a null tenant fails closed without queuing unowned work', () async {
      final ctx = await _makeContainer(isOnline: false, tenantId: null);
      addTearDown(ctx.container.dispose);
      await seedSelectionWithMarks(ctx.container, ctx.api);

      final ok = await _notifier(ctx.container).saveGrades();

      expect(ok, isFalse);
      expect(ctx.queue.pending, isEmpty);
      expect(_state(ctx.container).error, contains('school'));
    });

    test('finishes safely when disposed during a refused offline save', () async {
      final ctx = await _makeContainer(isOnline: false);
      await seedSelectionWithMarks(ctx.container, ctx.api);

      final save = _notifier(ctx.container).saveGrades();
      ctx.container.dispose();

      expect(await save, isFalse);
      expect(ctx.queue.pendingCount, 0);
    });
  });

  // -------------------------------------------------------------------------
  // gradeClassesProvider
  // -------------------------------------------------------------------------
  group('gradeClassesProvider', () {
    test('returns a bare List payload cast to maps', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/classes'] = <Map<String, dynamic>>[
        {'id': 'c1', 'name': 'Grade 5A'},
        {'id': 'c2', 'name': 'Grade 5B'},
      ];
      ctx.api.getResponses['/grades/assessments/list'] = [
        {'id': 'a1', 'name': 'A1', 'max_marks': 100, 'class_section_id': 'c1'},
        {'id': 'a2', 'name': 'A2', 'max_marks': 100, 'class_section_id': 'c2'},
      ];

      final classes = await ctx.container.read(gradeClassesProvider.future);

      expect(classes, hasLength(2));
      expect(classes.first['id'], 'c1');
    });

    test('returns a {data: [...]} wrapped payload', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/classes'] = {
        'data': <Map<String, dynamic>>[
          {'id': 'c9', 'name': 'Grade 6'},
        ],
      };
      ctx.api.getResponses['/grades/assessments/list'] = [
        {'id': 'a9', 'name': 'A9', 'max_marks': 100, 'class_section_id': 'c9'},
      ];

      final classes = await ctx.container.read(gradeClassesProvider.future);

      expect(classes, hasLength(1));
      expect(classes.single['id'], 'c9');
    });

    test('returns an empty list for an unexpected payload', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/classes'] = 'nope';

      final classes = await ctx.container.read(gradeClassesProvider.future);

      expect(classes, isEmpty);
    });
  });

  // -------------------------------------------------------------------------
  // GradeEntryState re-export + derived getters (exercised via the notifier)
  // -------------------------------------------------------------------------
  group('GradeEntryState derived getters', () {
    test('filledCount and selectedAssessment reflect live notifier state',
        () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/grades/assessments/list'] = [
        {'id': 'a1', 'name': 'Midterm', 'max_marks': 100},
      ];
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
        {'student_id': 's2', 'student_name': 'Bob'},
      ];

      final n = _notifier(ctx.container);
      await n.loadAssessments('class-1');
      await n.selectAssessment('a1');
      n.updateMarks('s1', 60);

      final s = _state(ctx.container);
      expect(s.filledCount, 1);
      expect(s.selectedAssessment, isNotNull);
      expect(s.selectedAssessment!.id, 'a1');
      // Sanity: the re-exported type is usable here.
      expect(s, isA<GradeEntryState>());
      expect(s.entries.first, isA<GradeEntryModel>());
    });
  });
}
