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

import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';

import '../../../core/offline/sync_service_test_helpers.dart';
import '../../../helpers/fake_secure_storage.dart';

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

  /// When a GET path substring is present here, the GET throws instead.
  final Set<String> throwGetPaths = {};

  /// Recorded POSTs.
  final List<({String path, dynamic data})> posts = [];
  bool postThrows = false;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (throwGetPaths.contains(path)) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'boom',
      );
    }
    final data = getResponses[path];
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T?,
    );
  }

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    posts.add((path: path, data: data));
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
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

/// Fake AuthNotifier returning a fixed AuthState so build() never reaches
/// Supabase.instance. GradeEntryNotifier.build() reads
/// `ref.read(authProvider).tenantId`.
class _FakeAuthNotifier extends AuthNotifier {
  final String? _tenantId;
  _FakeAuthNotifier(this._tenantId);

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: const ['teacher'],
        tenantId: _tenantId,
      );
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
      classesDaoProvider.overrideWithValue(db.classesDao),
      isOnlineProvider.overrideWithValue(isOnline),
      syncQueueProvider.overrideWithValue(queue),
      authProvider.overrideWith(() => _FakeAuthNotifier(tenantId)),
    ],
  );
  // The real screen watches this auto-dispose provider while async saves run.
  // Keep the test subject live for state assertions across queue I/O as well.
  container.listen(gradeEntryProvider, (_, __) {}, fireImmediately: true);
  return (container: container, api: api, queue: queue);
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

    test('falls back to empty list for an unexpected payload shape', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      // A Map without a `data` List → empty.
      ctx.api.getResponses['/grades/assessments/list'] = {'unexpected': true};

      await _notifier(ctx.container).loadAssessments('class-x');

      final s = _state(ctx.container);
      expect(s.assessments, isEmpty);
      expect(s.error, isNull);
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

    test('falls back to empty entries for an unexpected payload', () async {
      final ctx = await _makeContainer();
      addTearDown(ctx.container.dispose);
      ctx.api.getResponses['/students'] = 42; // neither List nor Map-with-data

      await _notifier(ctx.container).loadStudents('class-z', 10);

      final s = _state(ctx.container);
      expect(s.entries, isEmpty);
      expect(s.isLoadingStudents, isFalse);
      expect(s.error, isNull);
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
      ctx.api.getResponses['/students'] = [
        {'student_id': 's1', 'student_name': 'Alice'},
      ];

      final n = _notifier(ctx.container);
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
    const kAssess = '77777777-7777-4777-8777-777777777777';
    const kClass = '88888888-8888-4888-8888-888888888888';

    Map<String, dynamic> rosterStudent({
      required String studentId,
      required String name,
      required String sectionId,
    }) =>
        {
          'id': studentId,
          'first_name': name,
          'last_name': 'Learner',
          'student_enrollments': [
            {
              'id': 'enrollment-$studentId',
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
      final body =
          (ctx.api.posts.single.data as List).cast<Map<String, dynamic>>();
      expect(body, hasLength(1));
      expect(body.single['assessment_id'], kAssess);
      // CreateGradeDto.class_id is persisted as grades.class_section_id, so
      // the DTO carries the student's enrolled SECTION id, not the parent.
      expect(body.single['class_id'], kSec);
      expect(body.single['tenant_id'], 'tenant-1');
      expect(body.single['student_id'], kStu1);
      expect((ctx.queue).pendingCount, 0);
    });

    test(
        'online DTO uses each student enrollment section, not assessment class',
        () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      final n = await seedRealRoster(ctx.container, ctx.api);

      expect(await n.saveGrades(), isTrue);

      final body =
          (ctx.api.posts.single.data as List).cast<Map<String, dynamic>>();
      expect(
        body.map((dto) => dto['class_id']),
        [kSec, kSec2],
        reason: 'grades.class_section_id must use each enrolled section',
      );
    });

    test('online failure falls back to the offline queue (savedOffline=true)',
        () async {
      final ctx = await _makeContainer(isOnline: true);
      addTearDown(ctx.container.dispose);
      await seedSelectionWithMarks(ctx.container, ctx.api);
      ctx.api.postThrows = true;

      final ok = await _notifier(ctx.container).saveGrades();

      expect(ok, isTrue);
      final s = _state(ctx.container);
      expect(s.savedOffline, isTrue);
      expect(s.isSaving, isFalse);
      // POST attempted once before fallback; one op now queued.
      expect(ctx.api.posts, hasLength(1));
      expect(ctx.queue.pendingCount, 1);
      final op = ctx.queue.pending.single;
      expect(op.table, 'grades');
      expect(op.tenantId, 'tenant-1');
    });

    test('offline path enqueues without hitting the network', () async {
      final ctx = await _makeContainer(isOnline: false);
      addTearDown(ctx.container.dispose);
      await seedSelectionWithMarks(ctx.container, ctx.api);

      final ok = await _notifier(ctx.container).saveGrades();

      expect(ok, isTrue);
      final s = _state(ctx.container);
      expect(s.savedOffline, isTrue);
      expect(s.isSaving, isFalse);
      expect(ctx.api.posts, isEmpty);
      expect(ctx.queue.pendingCount, 1);
    });

    test('offline replay uses each student enrollment section', () async {
      final ctx = await _makeContainer(isOnline: false);
      addTearDown(ctx.container.dispose);
      final n = await seedRealRoster(ctx.container, ctx.api);

      expect(await n.saveGrades(), isTrue);

      expect(
        ctx.queue.pending.map((op) => op.data['class_section_id']),
        [kSec, kSec2],
        reason: 'sync replay must carry genuine per-student section FKs',
      );
    });

    test('a null tenant id still saves and queues an empty tenant offline',
        () async {
      final ctx = await _makeContainer(isOnline: false, tenantId: null);
      addTearDown(ctx.container.dispose);
      await seedSelectionWithMarks(ctx.container, ctx.api);

      final ok = await _notifier(ctx.container).saveGrades();

      expect(ok, isTrue);
      expect(ctx.queue.pending.single.tenantId, '');
    });

    test('finishes safely when disposed during an offline save', () async {
      final ctx = await _makeContainer(isOnline: false);
      await seedSelectionWithMarks(ctx.container, ctx.api);

      final save = _notifier(ctx.container).saveGrades();
      ctx.container.dispose();

      expect(await save, isTrue);
      expect(ctx.queue.pendingCount, 1);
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
