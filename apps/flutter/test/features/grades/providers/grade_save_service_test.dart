import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/grades/providers/grade_save_service.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

class _RecordingQueue {
  final List<SyncOperation> calls = [];
  bool throwOnEnqueue = false;

  Future<void> enqueue(SyncOperation operation) async {
    if (throwOnEnqueue) throw StateError('queue is full');
    calls.add(operation);
  }
}

class _ApiPostRecorder {
  final List<({String path, Map<String, dynamic> body})> calls = [];
  Object? throwOnCall;

  Future<void> call(String path, Map<String, dynamic> body) async {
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
  group('GradeSaveService.buildPayload', () {
    test('packs assessment, class, tenant and grades into the bulk shape', () {
      final entries = [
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

      final payload = GradeSaveService.buildPayload(
        assessmentId: 'a1',
        classId: 'c1',
        tenantId: 't1',
        filledEntries: entries,
      );

      expect(payload['assessment_id'], 'a1');
      expect(payload['class_id'], 'c1');
      expect(payload['tenant_id'], 't1');
      final grades = payload['grades'] as List;
      expect(grades, hasLength(2));
      expect((grades[0] as Map)['student_id'], 's1');
      expect((grades[0] as Map)['marks_obtained'], 80);
      expect((grades[1] as Map)['letter_grade'], 'A');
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
    test('POSTs payload to /grades/bulk-upsert', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save({
        'assessment_id': 'a1',
        'class_id': 'c1',
        'grades': const <Map<String, dynamic>>[],
      });

      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);
      expect(api.calls, hasLength(1));
      expect(api.calls.single.path, '/grades/bulk-upsert');
      expect(queue.calls, isEmpty);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — offline path
  // ---------------------------------------------------------------------------
  group('GradeSaveService.save — offline path', () {
    test('queues the payload when device is offline', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save({'assessment_id': 'a1'});

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, isEmpty);
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.table, 'grades');
      expect(queue.calls.single.tenantId, 'tenant-1');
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
      await service.save({'assessment_id': 'a1'});
      expect(queue.calls.single.tenantId, '');
    });

    test('queues a unique UUID per operation', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _build(api: api, queue: queue, isOnline: false);

      await service.save({'assessment_id': 'a1'});
      await service.save({'assessment_id': 'a2'});

      final ids = queue.calls.map((c) => c.id).toList();
      expect(ids.toSet().length, ids.length);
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

      final result = await service.save({'assessment_id': 'a1'});

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      expect(queue.calls, hasLength(1));
    });

    test('returns failure with original error when API and queue both fail',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('5xx');
      final queue = _RecordingQueue()..throwOnEnqueue = true;
      final service = _build(api: api, queue: queue, isOnline: true);

      final result = await service.save({'assessment_id': 'a1'});

      expect(result.success, isFalse);
      expect(result.errorMessage, contains('5xx'));
    });

    test('returns generic error when offline queue rejects', () async {
      // No prior API failure, so the queue rejection has no original error
      // to propagate — fall back to the generic 'Failed to save grades'.
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue()..throwOnEnqueue = true;
      final service = _build(api: api, queue: queue, isOnline: false);

      final result = await service.save({'assessment_id': 'a1'});

      expect(result.success, isFalse);
      expect(result.errorMessage, 'Failed to save grades');
    });
  });
}
