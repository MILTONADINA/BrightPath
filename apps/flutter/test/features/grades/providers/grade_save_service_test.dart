import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/providers/grade_save_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

/// A pure connectivity drop (no server response) — the ONLY error class that
/// legitimately falls back to the offline queue.
DioException _connectionError() => DioException(
      requestOptions: RequestOptions(path: '/grades/bulk-upsert'),
      type: DioExceptionType.connectionError,
      message: 'no network',
    );

/// A server HTTP rejection (e.g. forbidNonWhitelisted 400, or a 409 stale
/// write) — must SURFACE as a real failure, never become a silent "saved
/// offline" poison op that 400s forever and loses marks.
DioException _badResponse(int status) => DioException(
      requestOptions: RequestOptions(path: '/grades/bulk-upsert'),
      type: DioExceptionType.badResponse,
      response: Response(
        statusCode: status,
        requestOptions: RequestOptions(path: '/grades/bulk-upsert'),
      ),
      message: 'property class_section_id should not exist',
    );

class _RecordingQueue {
  final List<SyncOperation> calls = [];
  Object? throwOnEnqueue;
  int? maxAccepted;

  Future<void> enqueue(SyncOperation operation) async {
    final t = throwOnEnqueue;
    if (t != null) throw t;
    if (maxAccepted case final limit? when calls.length >= limit) {
      throw _queueFullError;
    }
    calls.add(operation);
  }

  Future<void> enqueueBatch(List<SyncOperation> operations) async {
    final t = throwOnEnqueue;
    if (t != null) throw t;
    if (maxAccepted case final limit?
        when calls.length + operations.length > limit) {
      throw _queueFullError;
    }
    calls.addAll(operations);
  }
}

/// The actionable guidance the real SyncQueueManager throws at the 500 cap.
final _queueFullError = StateError(
  'Sync queue is full (500 unresolved operations); cannot accept new offline '
  'write without dropping pending data. Reconnect to sync before saving more.',
);

class _ApiPostRecorder {
  final List<({String path, Object body})> calls = [];
  Object? throwOnCall;

  Future<void> call(String path, Object body) async {
    calls.add((path: path, body: body));
    final t = throwOnCall;
    if (t != null) {
      throwOnCall = null;
      throw t;
    }
  }
}

// Real UUIDs — save() hard-validates every FK id (and each grade's student_id)
// before either POST or enqueue, mirroring both backend write DTOs so a
// non-UUID id can never become a rejected online write or poison replay op.
const kStu1 = '11111111-1111-4111-8111-111111111111';
const kStu2 = '22222222-2222-4222-8222-222222222222';
const kSubj = '44444444-4444-4444-8444-444444444444';
const kSec = '55555555-5555-4555-8555-555555555555';
const kTerm = '66666666-6666-4666-8666-666666666666';
const kAssess = '77777777-7777-4777-8777-777777777777';

GradeSaveService _build({
  required _ApiPostRecorder api,
  required _RecordingQueue queue,
  required bool isOnline,
  String? tenantId = 'tenant-1',
  String? userId = 'teacher-a',
}) {
  return GradeSaveService.withDeps(
    apiPost: api.call,
    isOnline: () => isOnline,
    enqueueSync: queue.enqueueBatch,
    tenantIdProvider: () => tenantId,
    userIdProvider: () => userId,
  );
}

void main() {
  // ---------------------------------------------------------------------------
  // GradeSaveResult — pure model
  // ---------------------------------------------------------------------------
  group('GradeSaveResult', () {
    test('success defaults to not offline', () {
      const r = GradeSaveResult(success: true);
      expect(r.success, isTrue);
      expect(r.savedOffline, isFalse);
      expect(r.errorMessage, isNull);
    });

    test('failure carries an error message', () {
      const r = GradeSaveResult(success: false, errorMessage: 'oops');
      expect(r.success, isFalse);
      expect(r.errorMessage, 'oops');
    });
  });

  // ---------------------------------------------------------------------------
  // buildPayload — pure helper
  // ---------------------------------------------------------------------------
  List<GradeEntryModel> buildEntries() => [
        GradeEntryModel(
          studentId: kStu1,
          studentName: 'Ada',
          maxMarks: 100,
          marksObtained: 80,
          letterGrade: 'B',
        ),
        GradeEntryModel(
          studentId: kStu2,
          studentName: 'Grace',
          maxMarks: 100,
          marksObtained: 95,
          letterGrade: 'A',
        ),
      ];

  Map<String, dynamic> buildSavePayload({String? tenantId = 't1'}) =>
      GradeSaveService.buildPayload(
        assessmentId: kAssess,
        tenantId: tenantId,
        filledEntries: buildEntries(),
        classSectionByStudent: const {kStu1: kSec, kStu2: kSec},
        subjectId: kSubj,
        termId: kTerm,
      );

  group('GradeSaveService.buildPayload', () {
    test('packs assessment, tenant, FK ids and per-student sections', () {
      final payload = buildSavePayload();

      expect(payload['assessment_id'], kAssess);
      expect(payload['tenant_id'], 't1');
      expect(payload['subject_id'], kSubj);
      expect(payload['term_id'], kTerm);
      final grades = payload['grades'] as List;
      expect(grades, hasLength(2));
      expect((grades[0] as Map)['student_id'], kStu1);
      expect((grades[0] as Map)['class_section_id'], kSec);
      expect((grades[0] as Map)['marks_obtained'], 80);
      expect((grades[1] as Map)['letter_grade'], 'A');
    });

    test('does not invent a section when a student has no resolution', () {
      final payload = GradeSaveService.buildPayload(
        assessmentId: kAssess,
        tenantId: 't1',
        filledEntries: const [],
        classSectionByStudent: const {},
      );
      expect(payload.containsKey('class_id'), isFalse);
      expect(payload.containsKey('class_section_id'), isFalse);
    });

    test('preserves a null tenantId', () {
      final payload = GradeSaveService.buildPayload(
        assessmentId: kAssess,
        tenantId: null,
        filledEntries: const [],
        classSectionByStudent: const {},
      );
      expect(payload['tenant_id'], isNull);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — online success
  // ---------------------------------------------------------------------------
  group('GradeSaveService.save — online success', () {
    test('POSTs the flat CreateGradeDto[] array the backend validates',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save({
        'assessment_id': kAssess,
        'tenant_id': 't1',
        'subject_id': kSubj,
        'term_id': kTerm,
        'grades': const [
          {
            'student_id': kStu1,
            'class_section_id': kSec,
            'marks_obtained': 80,
            'max_marks': 100,
            'letter_grade': 'A',
          },
        ],
      });

      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(api.calls.single.path, '/grades/bulk-upsert');
      // Body is a flat array of per-grade DTOs (NOT the historical map).
      final body = api.calls.single.body as List;
      expect(body, hasLength(1));
      final dto = body.single as Map<String, dynamic>;
      expect(dto, {
        'tenant_id': 't1',
        'student_id': kStu1,
        'subject_id': kSubj,
        'assessment_id': kAssess,
        // CreateGradeDto.class_id is persisted verbatim as
        // grades.class_section_id, so the mapper must emit the SECTION id —
        // classes.id here failed the class_sections FK on every upsert.
        'class_id': kSec,
        'term_id': kTerm,
        'marks_obtained': 80,
        'max_marks': 100,
        'letter_grade': 'A',
      });
      // No stray keys that forbidNonWhitelisted would 400 on.
      expect(dto.containsKey('class_section_id'), isFalse);
      expect(dto.containsKey('grades'), isFalse);
      expect(queue.calls, isEmpty);
    });

    test('chunks a 101-row roster into backend-safe writes', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: true);
      final grades = [
        for (var i = 0; i < 101; i++)
          {
            'student_id':
                '00000000-0000-4000-8000-${i.toString().padLeft(12, '0')}',
            'class_section_id': kSec,
            'marks_obtained': 80,
            'max_marks': 100,
          },
      ];

      final result = await service.save({
        'assessment_id': kAssess,
        'tenant_id': 't1',
        'subject_id': kSubj,
        'term_id': kTerm,
        'grades': grades,
      });

      expect(result.success, isTrue);
      expect(api.calls, hasLength(2));
      expect(api.calls[0].body, hasLength(100));
      expect(api.calls[1].body, hasLength(1));
      expect(queue.calls, isEmpty);
    });

    test('does not POST when a student section could not be resolved',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save({
        'assessment_id': kAssess,
        'tenant_id': 't1',
        'subject_id': kSubj,
        'term_id': kTerm,
        'grades': const [
          {
            'student_id': kStu1,
            'class_section_id': null,
            'marks_obtained': 80,
            'max_marks': 100,
          },
        ],
      });

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('class section could not be resolved'),
      );
      expect(api.calls, isEmpty);
      expect(queue.calls, isEmpty);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — offline path
  // ---------------------------------------------------------------------------
  group('GradeSaveService.save — offline path', () {
    test('queues ONE op per grade matching the single-record DTO', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save(buildSavePayload());

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, isEmpty);
      // One op per grade (2 filled entries), NOT one bulk op.
      expect(queue.calls, hasLength(2));
      final op = queue.calls.first;
      expect(op.table, 'grades');
      expect(op.tenantId, 'tenant-1');
      // data must match SyncPushGradeDto exactly — no bulk keys.
      expect(op.data['id'], isNotNull);
      expect(op.data['student_id'], kStu1);
      expect(op.data['subject_id'], kSubj);
      expect(op.data['assessment_id'], kAssess);
      expect(op.data['class_section_id'], kSec);
      expect(op.data['term_id'], kTerm);
      expect(op.data['marks_obtained'], 80);
      expect(op.data['max_marks'], 100);
      expect(op.data.containsKey('grades'), isFalse);
      expect(op.data.containsKey('tenant_id'), isFalse);
    });

    test('a missing tenant fails closed without an unowned queue row',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(
        api: api,
        queue: queue,
        isOnline: false,
        tenantId: null,
      );
      final result = await service.save(buildSavePayload(tenantId: null));
      expect(result.success, isFalse);
      expect(result.errorMessage, contains('account and school'));
      expect(queue.calls, isEmpty);
    });

    test('queues a unique op UUID per operation', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      await service.save(buildSavePayload());

      final ids = queue.calls.map((c) => c.id).toList();
      expect(ids.toSet().length, ids.length);
    });

    test('a queue-cap failure persists none of the grades from one Save',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue()..maxAccepted = 1;
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save(buildSavePayload());

      expect(result.success, isFalse);
      expect(queue.calls, isEmpty);
    });

    test('empty grades list enqueues nothing', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save({'assessment_id': kAssess});

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(queue.calls, isEmpty);
    });

    // F-023b: an assessment row with null subject_id/term_id would enqueue a
    // poison op (subject_id/term_id '') that 400s on every offline replay.
    // Validate BEFORE enqueueing and surface actionable guidance instead.
    test('refuses to enqueue when subject_id is missing', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save({
        'assessment_id': kAssess,
        'subject_id': null,
        'term_id': kTerm,
        'grades': const [
          {
            'student_id': kStu1,
            'class_section_id': kSec,
            'marks_obtained': 80,
            'max_marks': 100,
          },
        ],
      });

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(
        result.errorMessage,
        'Cannot save grades — the assessment is missing a valid subject or '
        'term. Refresh and retry.',
      );
      expect(queue.calls, isEmpty);
    });

    test('refuses to enqueue when term_id is empty', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save({
        'assessment_id': kAssess,
        'subject_id': kSubj,
        'term_id': '',
        'grades': const [
          {
            'student_id': kStu1,
            'class_section_id': kSec,
            'marks_obtained': 80,
            'max_marks': 100,
          },
        ],
      });

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('assessment is missing a valid subject or term'),
      );
      expect(queue.calls, isEmpty);
    });

    test('refuses to enqueue a non-UUID FK id (poison-op guard)', () async {
      // SyncPushGradeDto is @IsUUID() on every FK — a merely non-empty check
      // let e.g. a legacy 'sec-1' slug through, 400ing on every replay.
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save({
        'assessment_id': kAssess,
        'subject_id': kSubj,
        'term_id': kTerm,
        'grades': const [
          {
            'student_id': kStu1,
            'class_section_id': 'sec-1', // not a UUID
            'marks_obtained': 80,
            'max_marks': 100,
          },
        ],
      });

      expect(result.success, isFalse);
      expect(queue.calls, isEmpty);
    });

    test('refuses to enqueue a non-UUID student id or out-of-range marks',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      final badStudent = await service.save({
        ...buildSavePayload(),
        'grades': const [
          {
            'student_id': 'ADM-042',
            'class_section_id': kSec,
            'marks_obtained': 80,
            'max_marks': 100,
          },
        ],
      });
      expect(badStudent.success, isFalse);
      expect(badStudent.errorMessage, contains('invalid student'));
      expect(queue.calls, isEmpty);

      // marks_obtained is @Min(0) @Max(9999.99) — a negative mark would 400
      // on every replay too.
      final negativeMarks = await service.save({
        ...buildSavePayload(),
        'grades': const [
          {
            'student_id': kStu1,
            'class_section_id': kSec,
            'marks_obtained': -5,
            'max_marks': 100,
          },
        ],
      });
      expect(negativeMarks.success, isFalse);
      expect(negativeMarks.errorMessage, contains('out-of-range'));
      expect(queue.calls, isEmpty);
    });

    test('refuses to enqueue when no real class_section_id resolves', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      // No per-grade class_section_id present → no valid section FK.
      final result = await service.save({
        'assessment_id': kAssess,
        'subject_id': kSubj,
        'term_id': kTerm,
        'grades': const [
          {'student_id': kStu1, 'marks_obtained': 80, 'max_marks': 100},
        ],
      });

      expect(result.success, isFalse);
      expect(queue.calls, isEmpty);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — connectivity drop → offline fallback (ONLY a true network error)
  // ---------------------------------------------------------------------------
  group('GradeSaveService.save — connectivity drop → offline fallback', () {
    test(
        '[R102 scope regression] a tenant switch during the failed request '
        'refuses the cross-school fallback', () async {
      var activeTenant = 'tenant-a-before-await';
      const author = 'user-u-stable';
      final queued = <SyncOperation>[];
      final service = GradeSaveService.withDeps(
        apiPost: (_, __) async {
          activeTenant = 'tenant-b-after-await';
          throw _connectionError();
        },
        isOnline: () => true,
        enqueueSync: (operations) async {
          if (operations.any((op) => op.tenantId != activeTenant)) {
            throw StateError('Offline save belongs to a different school.');
          }
          queued.addAll(operations);
        },
        tenantIdProvider: () => activeTenant,
        userIdProvider: () => author,
      );

      final result = await service.save(
        buildSavePayload(tenantId: 'tenant-a-before-await'),
      );

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, contains('different school'));
      expect(queued, isEmpty);
    });

    test('falls back to queue when the API call is a connectivity error',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save(buildSavePayload());

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      // One op per grade (2 filled entries) on fallback.
      expect(queue.calls, hasLength(2));
      expect(queue.calls.every((op) => op.tenantId == 'tenant-1'), isTrue);
      expect(queue.calls.every((op) => op.userId == 'teacher-a'), isTrue);
    });

    test(
        'queues only the unwritten tail after a later batch loses connectivity',
        () async {
      final calls = <Object>[];
      final queue = _RecordingQueue();
      final service = GradeSaveService.withDeps(
        apiPost: (_, body) async {
          calls.add(body);
          if (calls.length == 2) throw _connectionError();
        },
        isOnline: () => true,
        enqueueSync: queue.enqueueBatch,
        tenantIdProvider: () => 'tenant-1',
        userIdProvider: () => 'teacher-a',
      );
      final grades = [
        for (var i = 0; i < 101; i++)
          {
            'student_id':
                '00000000-0000-4000-8000-${i.toString().padLeft(12, '0')}',
            'class_section_id': kSec,
            'marks_obtained': 80,
            'max_marks': 100,
          },
      ];

      final result = await service.save({
        'assessment_id': kAssess,
        'tenant_id': 't1',
        'subject_id': kSubj,
        'term_id': kTerm,
        'grades': grades,
      });

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(calls, hasLength(2));
      expect(queue.calls, hasLength(1));
      expect(
        queue.calls.single.data['student_id'],
        '00000000-0000-4000-8000-000000000100',
      );
    });

    test('returns failure with original error when conn-drop and queue fail',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue()..throwOnEnqueue = Exception('disk full');
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save(buildSavePayload());

      expect(result.success, isFalse);
      // A non-StateError enqueue failure surfaces the original connectivity err.
      expect(result.errorMessage, contains('no network'));
    });

    test('surfaces the queue-full guidance instead of the connectivity error',
        () async {
      // FLT-7: the queue-full StateError carries the only actionable
      // guidance — it must win over the swallowed connectivity error.
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue()..throwOnEnqueue = _queueFullError;
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save(buildSavePayload());

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('Reconnect to sync before saving more'),
      );
      expect(result.errorMessage, isNot(contains('no network')));
    });

    test('returns generic error when offline queue rejects', () async {
      // No prior API failure and a non-StateError rejection — fall back to
      // the generic 'Failed to save grades'.
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue()..throwOnEnqueue = Exception('disk full');
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save(buildSavePayload());

      expect(result.success, isFalse);
      expect(result.errorMessage, 'Failed to save grades');
    });

    test('surfaces the queue-full guidance on the direct offline path',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue()..throwOnEnqueue = _queueFullError;
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save(buildSavePayload());

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('Reconnect to sync before saving more'),
      );
    });
  });

  // ---------------------------------------------------------------------------
  // save() — server rejection (4xx/5xx) → surface a REAL error, never queue.
  // R9-22: the old code unconditionally fell back to offline on ANY error, so a
  // backend 400 (forbidNonWhitelisted rejecting a stray key, or a validation
  // failure) or a 409 stale-write showed "Saved offline" while the grades were
  // REJECTED — a poison op that 400s forever and silently loses marks. A server
  // HTTP response must surface as a real failure, never become a queued op.
  // ---------------------------------------------------------------------------
  group('GradeSaveService.save — server rejection surfaces, never queues', () {
    test('a 400 badResponse surfaces a failure and does NOT enqueue', () async {
      final api = _ApiPostRecorder()..throwOnCall = _badResponse(400);
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save(buildSavePayload());

      expect(
        result.success,
        isFalse,
        reason: 'rejected grades must not report success',
      );
      expect(
        result.savedOffline,
        isFalse,
        reason: 'a 400 is NOT "saved offline" — it was rejected',
      );
      expect(result.errorMessage, isNotNull);
      expect(
        queue.calls,
        isEmpty,
        reason: 'a 400 must never become a poison op in the sync queue',
      );
    });

    test('a 409 stale-write badResponse surfaces and does NOT enqueue',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _badResponse(409);
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save(buildSavePayload());

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(queue.calls, isEmpty);
    });

    test('a non-Dio error also surfaces and does NOT enqueue', () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('boom');
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save(buildSavePayload());

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(queue.calls, isEmpty);
    });
  });
}
