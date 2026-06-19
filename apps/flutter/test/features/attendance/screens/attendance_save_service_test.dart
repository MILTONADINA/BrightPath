import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_save_service.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/core/offline/sync_queue.dart';

import '../../../core/offline/sync_queue_extended_helpers.dart';
import '../../../helpers/fake_secure_storage.dart';

/// A pure connectivity drop (no server response) — the ONLY error class that
/// legitimately falls back to the offline queue.
DioException _connectionError() => DioException(
      requestOptions: RequestOptions(path: '/attendance/records/bulk'),
      type: DioExceptionType.connectionError,
      message: 'no network',
    );

/// A server HTTP rejection (e.g. the validation pipe's 400, or a 409 stale
/// write) — must SURFACE as a real failure, never become a silent "saved
/// offline" poison op that 400s forever and loses the day's marks.
DioException _badResponse(int status) => DioException(
      requestOptions: RequestOptions(path: '/attendance/records/bulk'),
      type: DioExceptionType.badResponse,
      response: Response(
        statusCode: status,
        requestOptions: RequestOptions(path: '/attendance/records/bulk'),
      ),
      message: 'property classId should not exist',
    );

/// Captures every enqueue call and lets the test inject failure
/// behaviour. A plain object — no inheritance, no platform channels.
class _RecordingQueue {
  final List<SyncOperation> calls = [];
  Object? throwOnEnqueue;

  Future<void> enqueue(SyncOperation operation) async {
    final t = throwOnEnqueue;
    if (t != null) throw t;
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

AttendanceSaveService _buildService({
  required _ApiPostRecorder api,
  required _RecordingQueue queue,
  required bool isOnline,
  String? tenantId = 'tenant-1',
}) {
  return AttendanceSaveService.withDeps(
    apiPost: api.call,
    isOnline: () => isOnline,
    enqueueSync: queue.enqueue,
    tenantIdProvider: () => tenantId,
  );
}

const _students = [
  AttendanceStudent(id: 's1', name: 'Ada', admissionNumber: 'A1'),
  AttendanceStudent(id: 's2', name: 'Grace', admissionNumber: 'A2'),
  AttendanceStudent(id: 's3', name: 'Margaret', admissionNumber: 'A3'),
];

void main() {
  // ---------------------------------------------------------------------------
  // AttendanceSaveResult — pure model tests
  // ---------------------------------------------------------------------------
  group('AttendanceSaveResult', () {
    test('success defaults to not offline', () {
      const result = AttendanceSaveResult(success: true);
      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);
    });

    test('savedOffline can be true', () {
      const result = AttendanceSaveResult(success: true, savedOffline: true);
      expect(result.savedOffline, isTrue);
    });

    test('failure carries an errorMessage', () {
      const result = AttendanceSaveResult(
        success: false,
        errorMessage: 'Network error',
      );
      expect(result.success, isFalse);
      expect(result.errorMessage, 'Network error');
    });
  });

  // ---------------------------------------------------------------------------
  // save() — online success
  // ---------------------------------------------------------------------------
  group('AttendanceSaveService.save — online success path', () {
    test('posts both present and absent payloads', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': true, 's3': false},
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);

      expect(api.calls, hasLength(2));
      expect(api.calls[0].path, '/attendance/records/bulk');
      expect(api.calls[0].body['status'], 'present');
      expect(api.calls[0].body['studentIds'], ['s1', 's2']);
      expect(api.calls[0].body['classId'], 'class-1');
      expect(api.calls[1].body['status'], 'absent');
      expect(api.calls[1].body['studentIds'], ['s3']);
      expect(queue.calls, isEmpty);
    });

    test('posts only present when nobody is absent', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': true, 's3': true},
      );

      expect(api.calls, hasLength(1));
      expect(api.calls.single.body['status'], 'present');
    });

    test('posts only absent when nobody is present', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': false, 's2': false, 's3': false},
      );

      expect(api.calls, hasLength(1));
      expect(api.calls.single.body['status'], 'absent');
    });

    test('treats students with no map entry as absent', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true},
      );

      // s2 and s3 have no entry → != true → absent
      expect(api.calls.last.body['studentIds'], ['s2', 's3']);
    });

    test("encodes today's date as ISO yyyy-MM-dd", () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );

      final today = DateTime.now().toIso8601String().split('T')[0];
      expect(api.calls.first.body['date'], today);
      expect(RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(today), isTrue);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — offline path
  // ---------------------------------------------------------------------------
  group('AttendanceSaveService.save — offline path', () {
    test('queues ONE op for the class/date carrying every student mark',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      final result = await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, isEmpty);
      // ONE op per (class,date), NOT one-per-student and NOT 2 bulk payloads.
      expect(queue.calls, hasLength(1));
      final op = queue.calls.single;
      expect(op.table, 'attendance_records');
      expect(op.tenantId, 'tenant-1');
      expect(op.type, SyncOperationType.create);
      // data must match SyncPushAttendanceDto exactly — no bulk keys.
      expect(op.data['id'], isNotNull);
      expect(op.data['class_id'], 'class-1');
      expect(op.data.containsKey('date'), isTrue);
      expect(op.data.containsKey('classId'), isFalse);
      expect(op.data.containsKey('studentIds'), isFalse);
      expect(op.data['status'], 'submitted');
      // The per-student present/absent marks actually round-trip.
      final entries = (op.data['entries'] as List).cast<Map<String, dynamic>>();
      expect(entries, hasLength(3));
      expect(
        entries.firstWhere((e) => e['student_id'] == 's1')['status'],
        'present',
      );
      expect(
        entries.firstWhere((e) => e['student_id'] == 's2')['status'],
        'absent',
      );
      expect(
        entries.firstWhere((e) => e['student_id'] == 's3')['status'],
        'absent',
      );
    });

    test('uses empty string when tenant id is null', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(
        api: api,
        queue: queue,
        isOnline: false,
        tenantId: null,
      );
      await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );
      expect(queue.calls.first.tenantId, '');
    });

    test('op carries a random id and a stable (class,date) entityId', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );

      final op = queue.calls.single;
      expect(op.id, isNotEmpty);
      // entityId is the deterministic record id so a re-save is idempotent.
      expect(op.entityId, op.data['id']);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — connectivity drop → offline fallback (ONLY a true network error)
  // ---------------------------------------------------------------------------
  group('AttendanceSaveService.save — connectivity drop → offline fallback', () {
    test('falls back to queue when the API call is a connectivity error',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      // One op for the class/date on fallback, carrying all 3 marks.
      expect(queue.calls, hasLength(1));
      expect((queue.calls.single.data['entries'] as List), hasLength(3));
    });

    test('returns failure when both the connectivity drop and the queue fail',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue()..throwOnEnqueue = Exception('disk full');
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );

      expect(result.success, isFalse);
      // A non-StateError enqueue failure surfaces a generic queue error.
      expect(result.errorMessage, contains('disk full'));
    });

    test('surfaces the queue-full guidance instead of the connectivity error',
        () async {
      // FLT-7: a REAL queue filled to its cap with unresolved ops — enqueue
      // throws the actionable queue-full StateError, which must reach the
      // user instead of the swallowed connectivity error.
      final manager = SyncQueueManager(storage: FakeSecureStorage());
      await manager.init();
      for (var i = 0; i < SyncQueueManager.maxQueueSize; i++) {
        await manager.enqueue(makeOp(id: 'op-$i', entityId: 'entity-$i'));
      }

      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final service = AttendanceSaveService.withDeps(
        apiPost: api.call,
        isOnline: () => true,
        enqueueSync: manager.enqueue,
        tenantIdProvider: () => 'tenant-1',
      );

      final result = await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('Reconnect to sync before saving more'),
      );
      expect(result.errorMessage, isNot(contains('no network')));
    });
  });

  // ---------------------------------------------------------------------------
  // save() — server rejection (4xx/5xx) → surface a REAL error, never queue.
  // R9-22: the old code unconditionally fell back to offline on ANY error, so a
  // backend 400 (e.g. forbidNonWhitelisted rejecting a bulk key) or a 409
  // stale-write showed "Saved offline" while the attendance was REJECTED — a
  // poison op that 400s forever and silently loses the day's marks. A server
  // HTTP response must surface as a real failure, never become a queued op.
  // ---------------------------------------------------------------------------
  group('AttendanceSaveService.save — server rejection surfaces, never queues',
      () {
    test('a 400 badResponse surfaces a failure and does NOT enqueue', () async {
      final api = _ApiPostRecorder()..throwOnCall = _badResponse(400);
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );

      expect(
        result.success,
        isFalse,
        reason: 'a rejected attendance batch must not report success',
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
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(queue.calls, isEmpty);
    });

    test('a non-Dio error also surfaces and does NOT enqueue', () async {
      final api = _ApiPostRecorder()..throwOnCall = StateError('boom');
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        classId: 'class-1',
        students: _students,
        attendance: const {'s1': true, 's2': false, 's3': false},
      );

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(queue.calls, isEmpty);
    });
  });
}
