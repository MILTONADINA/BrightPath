import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/providers/grade_save_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

class _RecordingQueue {
  final List<SyncOperation> calls = [];
  Object? throwOnEnqueue;

  Future<void> enqueue(SyncOperation operation) async {
    final t = throwOnEnqueue;
    if (t != null) throw t;
    calls.add(operation);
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

GradeSaveService _build({
  required _ApiPostRecorder api,
  required _RecordingQueue queue,
  required bool isOnline,
  String? tenantId = 'tenant-1',
}) {
  return GradeSaveService.withDeps(
    apiPost: api.call,
    isOnline: () => isOnline,
    enqueueSync: queue.enqueue,
    tenantIdProvider: () => tenantId,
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
          studentId: 's1',
          studentName: 'Ada',
          maxMarks: 100,
          marksObtained: 80,
          letterGrade: 'B',
        ),
        GradeEntryModel(
          studentId: 's2',
          studentName: 'Grace',
          maxMarks: 100,
          marksObtained: 95,
          letterGrade: 'A',
        ),
      ];

  Map<String, dynamic> buildSavePayload({String? tenantId = 't1'}) =>
      GradeSaveService.buildPayload(
        assessmentId: 'a1',
        classId: 'c1',
        tenantId: tenantId,
        filledEntries: buildEntries(),
        subjectId: 'subj-1',
        classSectionId: 'sec-1',
        termId: 'term-1',
      );

  group('GradeSaveService.buildPayload', () {
    test('packs assessment, class, tenant, FK ids and grades', () {
      final payload = buildSavePayload();

      expect(payload['assessment_id'], 'a1');
      expect(payload['class_id'], 'c1');
      expect(payload['tenant_id'], 't1');
      expect(payload['subject_id'], 'subj-1');
      expect(payload['class_section_id'], 'sec-1');
      expect(payload['term_id'], 'term-1');
      final grades = payload['grades'] as List;
      expect(grades, hasLength(2));
      expect((grades[0] as Map)['student_id'], 's1');
      expect((grades[0] as Map)['marks_obtained'], 80);
      expect((grades[1] as Map)['letter_grade'], 'A');
    });

    test('class_section_id falls back to classId when not supplied', () {
      final payload = GradeSaveService.buildPayload(
        assessmentId: 'a1',
        classId: 'c1',
        tenantId: 't1',
        filledEntries: const [],
      );
      expect(payload['class_section_id'], 'c1');
    });

    test('preserves a null tenantId', () {
      final payload = GradeSaveService.buildPayload(
        assessmentId: 'a1',
        classId: 'c1',
        tenantId: null,
        filledEntries: const [],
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
        'assessment_id': 'a1',
        'class_id': 'c1',
        'tenant_id': 't1',
        'subject_id': 'subj-1',
        'class_section_id': 'sec-1',
        'term_id': 'term-1',
        'grades': const [
          {
            'student_id': 's1',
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
        'student_id': 's1',
        'subject_id': 'subj-1',
        'assessment_id': 'a1',
        'class_id': 'c1',
        'term_id': 'term-1',
        'marks_obtained': 80,
        'max_marks': 100,
        'letter_grade': 'A',
      });
      // No stray keys that forbidNonWhitelisted would 400 on.
      expect(dto.containsKey('class_section_id'), isFalse);
      expect(dto.containsKey('grades'), isFalse);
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
      expect(op.data['student_id'], 's1');
      expect(op.data['subject_id'], 'subj-1');
      expect(op.data['assessment_id'], 'a1');
      expect(op.data['class_section_id'], 'sec-1');
      expect(op.data['term_id'], 'term-1');
      expect(op.data['marks_obtained'], 80);
      expect(op.data['max_marks'], 100);
      expect(op.data.containsKey('grades'), isFalse);
      expect(op.data.containsKey('tenant_id'), isFalse);
    });

    test('uses empty string when tenant id is null', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(
        api: api,
        queue: queue,
        isOnline: false,
        tenantId: null,
      );
      await service.save(buildSavePayload(tenantId: null));
      expect(queue.calls.first.tenantId, '');
    });

    test('queues a unique op UUID per operation', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      await service.save(buildSavePayload());

      final ids = queue.calls.map((c) => c.id).toList();
      expect(ids.toSet().length, ids.length);
    });

    test('empty grades list enqueues nothing', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save({'assessment_id': 'a1'});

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
        'assessment_id': 'a1',
        'class_id': 'c1',
        'class_section_id': 'sec-1',
        'subject_id': null,
        'term_id': 'term-1',
        'grades': const [
          {'student_id': 's1', 'marks_obtained': 80, 'max_marks': 100},
        ],
      });

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(
        result.errorMessage,
        'Cannot save grades offline — assessment missing subject/term. '
        'Reconnect and retry.',
      );
      expect(queue.calls, isEmpty);
    });

    test('refuses to enqueue when term_id is empty', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save({
        'assessment_id': 'a1',
        'class_id': 'c1',
        'class_section_id': 'sec-1',
        'subject_id': 'subj-1',
        'term_id': '',
        'grades': const [
          {'student_id': 's1', 'marks_obtained': 80, 'max_marks': 100},
        ],
      });

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('assessment missing subject/term'),
      );
      expect(queue.calls, isEmpty);
    });

    test('refuses to enqueue when no real class_section_id resolves', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      // Neither class_section_id nor class_id present → no valid section FK.
      final result = await service.save({
        'assessment_id': 'a1',
        'subject_id': 'subj-1',
        'term_id': 'term-1',
        'grades': const [
          {'student_id': 's1', 'marks_obtained': 80, 'max_marks': 100},
        ],
      });

      expect(result.success, isFalse);
      expect(queue.calls, isEmpty);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — online failure → offline fallback
  // ---------------------------------------------------------------------------
  group('GradeSaveService.save — online failure → offline fallback', () {
    test('falls back to queue when API call rejects', () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('5xx');
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save(buildSavePayload());

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      // One op per grade (2 filled entries) on fallback.
      expect(queue.calls, hasLength(2));
    });

    test('returns failure with original error when API and queue both fail',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('5xx');
      final queue = _RecordingQueue()..throwOnEnqueue = Exception('disk full');
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save(buildSavePayload());

      expect(result.success, isFalse);
      // A non-StateError enqueue failure surfaces the original online error.
      expect(result.errorMessage, contains('5xx'));
    });

    test('surfaces the queue-full guidance instead of the online error',
        () async {
      // FLT-7: the queue-full StateError carries the only actionable
      // guidance — it must win over the swallowed online '5xx'.
      final api = _ApiPostRecorder()..throwOnCall = StateError('5xx');
      final queue = _RecordingQueue()..throwOnEnqueue = _queueFullError;
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save(buildSavePayload());

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('Reconnect to sync before saving more'),
      );
      expect(result.errorMessage, isNot(contains('5xx')));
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
}
