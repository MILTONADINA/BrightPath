import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/data/attendance_snapshot_cache.dart';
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
  int? throwOnCallNumber;

  Future<void> call(String path, Map<String, dynamic> body) async {
    calls.add((path: path, body: body));
    if (throwOnCallNumber != null) {
      if (calls.length == throwOnCallNumber) throw throwOnCall!;
      return;
    }
    final t = throwOnCall;
    if (t != null) {
      throwOnCall = null;
      throw t;
    }
  }

  Future<Object?> callWithResponse(
    String path,
    Map<String, dynamic> body,
  ) async {
    await call(path, body);
    if (body['entries'] is List) {
      return {'data': body};
    }
    return {
      'data': [
        for (final studentId in body['studentIds'] as List)
          {
            'attendance_record_id': kPartialRecord,
            'student_id': studentId,
            'status': body['status'],
            'updated_at': '2026-08-14T09:0${calls.length}:00.000Z',
          },
      ],
    };
  }
}

AttendanceSaveService _buildService({
  required _ApiPostRecorder api,
  required _RecordingQueue queue,
  required bool isOnline,
  String? tenantId = 'tenant-1',
  String? userId = 'teacher-a',
  bool captureResponses = false,
  String loadedCalendarDay = kCalendarDay,
}) {
  return AttendanceSaveService.withDeps(
    apiPost: api.call,
    isOnline: () => isOnline,
    enqueueSync: queue.enqueue,
    tenantIdProvider: () => tenantId,
    userIdProvider: () => userId,
    apiPostWithResponse: captureResponses ? api.callWithResponse : null,
    loadedCalendarDay: loadedCalendarDay,
  );
}

// Real UUIDs — save() only queues UUID student ids now, mirroring the sync
// replay DTO's @IsUUID on entries[].student_id (non-UUID ids are poison ops).
const kS1 = '11111111-1111-4111-8111-111111111111';
const kS2 = '22222222-2222-4222-8222-222222222222';
const kS3 = '33333333-3333-4333-8333-333333333333';
const kClass = '44444444-4444-4444-8444-444444444444';
const kLargeClass = '55555555-5555-4555-8555-555555555555';
const kMixedClass = '66666666-6666-4666-8666-666666666666';
const kPartialRecord = '77777777-7777-4777-8777-777777777777';
const kCalendarDay = '2026-08-22';

const _students = [
  AttendanceStudent(id: kS1, name: 'Ada', admissionNumber: 'A1'),
  AttendanceStudent(id: kS2, name: 'Grace', admissionNumber: 'A2'),
  AttendanceStudent(id: kS3, name: 'Margaret', admissionNumber: 'A3'),
];

String _studentUuid(int index) =>
    '00000000-0000-4000-8000-${index.toRadixString(16).padLeft(12, '0')}';

List<AttendanceStudent> _largeRoster(int count) => [
      for (var index = 1; index <= count; index++)
        AttendanceStudent(
          id: _studentUuid(index),
          name: 'Student $index',
          admissionNumber: 'R$index',
        ),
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
    test('empty roster fails without posting or queueing', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(
        api: api,
        queue: queue,
        isOnline: true,
      );

      final result = await service.save(
        classId: kClass,
        students: const [],
        attendance: const {},
      );

      expect(result.success, isFalse);
      expect(api.calls, isEmpty);
      expect(queue.calls, isEmpty);
    });

    test('an above-bulk-size roster is posted as one atomic transaction',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final roster = _largeRoster(101);
      final service = _buildService(
        api: api,
        queue: queue,
        isOnline: true,
        captureResponses: true,
      );

      final result = await service.save(
        classId: kLargeClass,
        students: roster,
        attendance: {for (final student in roster) student.id: 'present'},
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(api.calls, hasLength(1));
      expect(api.calls.single.path, '/sync/record/attendance_records');
      final entries = (api.calls.single.body['entries'] as List)
          .cast<Map<String, dynamic>>();
      expect(entries, hasLength(101));
      expect(entries.first['student_id'], _studentUuid(1));
      expect(entries.last['student_id'], _studentUuid(101));
      expect(queue.calls, isEmpty);
    });

    test('a connectivity failure queues the entire atomic roster exactly once',
        () async {
      final api = _ApiPostRecorder()
        ..throwOnCall = _connectionError()
        ..throwOnCallNumber = 1;
      final queue = _RecordingQueue();
      final roster = _largeRoster(102);
      final service = _buildService(
        api: api,
        queue: queue,
        isOnline: true,
        captureResponses: true,
      );
      final statuses = {
        for (final student in roster) student.id: 'present',
        roster.first.id: 'absent',
      };

      final result = await service.save(
        classId: kMixedClass,
        students: roster,
        attendance: statuses,
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      expect(queue.calls, hasLength(1));
      final entries = (queue.calls.single.data['entries'] as List)
          .cast<Map<String, dynamic>>();
      expect(entries, hasLength(102));
      expect(
        entries.where((entry) => entry['status'] == 'absent').toList(),
        [
          {'student_id': roster.first.id, 'status': 'absent'},
        ],
      );
      expect(
        entries.where((entry) => entry['status'] == 'present'),
        hasLength(101),
      );
      expect(entries.last, {
        'student_id': roster.last.id,
        'status': 'present',
      });
    });

    test(
        'a lost atomic response queues the same complete replay without needing a server id',
        () async {
      final api = _ApiPostRecorder()
        ..throwOnCall = _connectionError()
        ..throwOnCallNumber = 1;
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: 'present', kS2: 'absent', kS3: 'absent'},
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, hasLength(1));
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.data['entries'], hasLength(3));
    });

    test('posts present and absent marks in one roster payload', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: true, kS3: false},
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, isNull);

      expect(api.calls, hasLength(1));
      expect(api.calls.single.path, '/sync/record/attendance_records');
      expect(api.calls.single.body['class_id'], kClass);
      expect(api.calls.single.body['entries'], [
        {'student_id': kS1, 'status': 'present'},
        {'student_id': kS2, 'status': 'present'},
        {'student_id': kS3, 'status': 'absent'},
      ]);
      expect(queue.calls, isEmpty);
    });

    test('posts only present when nobody is absent', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: true, kS3: true},
      );

      expect(api.calls, hasLength(1));
      expect(
        (api.calls.single.body['entries'] as List)
            .every((entry) => (entry as Map)['status'] == 'present'),
        isTrue,
      );
    });

    test('posts only absent when nobody is present', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: false, kS2: false, kS3: false},
      );

      expect(api.calls, hasLength(1));
      expect(
        (api.calls.single.body['entries'] as List)
            .every((entry) => (entry as Map)['status'] == 'absent'),
        isTrue,
      );
    });

    test('treats students with no map entry as absent', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true},
      );

      final entries = (api.calls.single.body['entries'] as List)
          .cast<Map<String, dynamic>>();
      expect(
        entries
            .where((entry) => entry['status'] == 'absent')
            .map((entry) => entry['student_id']),
        [kS2, kS3],
      );
    });

    test('encodes the loaded calendar day as ISO yyyy-MM-dd', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
      );

      expect(api.calls.first.body['date'], kCalendarDay);
      expect(
        RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(kCalendarDay),
        isTrue,
      );
    });
  });

  // ---------------------------------------------------------------------------
  // save() — offline path
  // ---------------------------------------------------------------------------
  group('AttendanceSaveService.save — offline path', () {
    test('rejects 501 students before acknowledging an unreplayable save',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final roster = _largeRoster(501);
      final service = _buildService(api: api, queue: queue, isOnline: false);

      final result = await service.save(
        classId: kLargeClass,
        students: roster,
        attendance: {for (final student in roster) student.id: 'present'},
      );

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, contains('more than 500 students'));
      expect(api.calls, isEmpty);
      expect(queue.calls, isEmpty);
    });

    test('queues ONE op for the class/date carrying every student mark',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      final result = await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(api.calls, isEmpty);
      // ONE op per (class,date), NOT one-per-student and NOT 2 bulk payloads.
      expect(queue.calls, hasLength(1));
      final op = queue.calls.single;
      expect(op.table, 'attendance_records');
      expect(op.tenantId, 'tenant-1');
      expect(op.userId, 'teacher-a');
      expect(op.type, SyncOperationType.create);
      // data must match SyncPushAttendanceDto exactly — no bulk keys.
      expect(op.data['id'], isNotNull);
      expect(op.data['class_id'], kClass);
      expect(op.data.containsKey('date'), isTrue);
      expect(op.data.containsKey('classId'), isFalse);
      expect(op.data.containsKey('studentIds'), isFalse);
      expect(op.data['status'], 'submitted');
      // The per-student present/absent marks actually round-trip.
      final entries = (op.data['entries'] as List).cast<Map<String, dynamic>>();
      expect(entries, hasLength(3));
      expect(
        entries.firstWhere((e) => e['student_id'] == kS1)['status'],
        'present',
      );
      expect(
        entries.firstWhere((e) => e['student_id'] == kS2)['status'],
        'absent',
      );
      expect(
        entries.firstWhere((e) => e['student_id'] == kS3)['status'],
        'absent',
      );
    });

    test('preserves cached late and excused statuses in the queued snapshot',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: 'present', kS2: 'late', kS3: 'excused'},
        baseUpdatedAt: '2026-07-31T08:00:00.000Z',
      );

      final entries = (queue.calls.single.data['entries'] as List)
          .cast<Map<String, dynamic>>();
      expect(
        entries.firstWhere((e) => e['student_id'] == kS2)['status'],
        'late',
      );
      expect(
        entries.firstWhere((e) => e['student_id'] == kS3)['status'],
        'excused',
      );
      expect(
        queue.calls.single.data['_base_updated_at'],
        '2026-07-31T08:00:00.000Z',
      );
    });

    test(
        '[R101-1 preservation] known-absent create fence is queued while '
        'first offline marks remain saveable', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      final result = await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: 'present', kS2: 'absent', kS3: 'late'},
        baseUpdatedAt: attendanceAbsentCreateFence,
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(queue.calls, hasLength(1));
      expect(
        queue.calls.single.data['_base_updated_at'],
        attendanceAbsentCreateFence,
      );
      final entries = (queue.calls.single.data['entries'] as List)
          .cast<Map<String, dynamic>>();
      expect(entries, hasLength(3));
      expect(
        entries.firstWhere((entry) => entry['student_id'] == kS1)['status'],
        'present',
      );
      expect(
        entries.firstWhere((entry) => entry['student_id'] == kS3)['status'],
        'late',
      );
    });

    test(
        'drops non-UUID student ids from the offline op (poison-op guard) '
        'and fails when none remain', () async {
      // SyncAttendanceEntryDto is @IsUUID() on entries[].student_id: a
      // malformed roster id would 400 on EVERY replay until eviction — losing
      // the whole class's marks after the teacher saw "Saved offline".
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      const malformed = [
        AttendanceStudent(id: kS1, name: 'Ada', admissionNumber: 'A1'),
        AttendanceStudent(id: '', name: 'Ghost', admissionNumber: ''),
        AttendanceStudent(id: 'stu-2', name: 'Bad Id', admissionNumber: 'A2'),
      ];
      final result = await service.save(
        classId: kClass,
        students: malformed,
        attendance: const {kS1: true, '': true, 'stu-2': false},
      );

      expect(result.success, isTrue);
      final entries = (queue.calls.single.data['entries'] as List)
          .cast<Map<String, dynamic>>();
      expect(entries, hasLength(1));
      expect(entries.single['student_id'], kS1);

      // All-invalid roster → surfaced failure, nothing queued.
      final queue2 = _RecordingQueue();
      final service2 = _buildService(api: api, queue: queue2, isOnline: false);
      final result2 = await service2.save(
        classId: kClass,
        students: const [
          AttendanceStudent(id: 'stu-9', name: 'Bad', admissionNumber: ''),
        ],
        attendance: const {'stu-9': true},
      );
      expect(result2.success, isFalse);
      expect(result2.errorMessage, contains('No valid students'));
      expect(queue2.calls, isEmpty);
    });

    test('refuses a non-UUID class id before it can become a poison op',
        () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      final result = await service.save(
        classId: 'class-not-a-uuid',
        students: _students,
        attendance: const {kS1: 'present', kS2: 'absent', kS3: 'absent'},
      );

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(result.errorMessage, contains('reload the class'));
      expect(api.calls, isEmpty);
      expect(queue.calls, isEmpty);
    });

    test('a missing owner fails closed without an unowned queue row', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(
        api: api,
        queue: queue,
        isOnline: false,
        tenantId: null,
      );
      final result = await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
      );
      expect(result.success, isFalse);
      expect(queue.calls, isEmpty);
    });

    test('op carries a random id and a stable (class,date) entityId', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: false);

      await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
      );

      final op = queue.calls.single;
      expect(op.id, isNotEmpty);
      // entityId is the deterministic record id so a re-save is idempotent.
      expect(op.entityId, op.data['id']);
    });

    test('uses the loaded tenant day for the durable attendance key', () async {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();
      final service = _buildService(
        api: api,
        queue: queue,
        isOnline: false,
        loadedCalendarDay: '2026-08-22',
      );

      await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
      );

      expect(queue.calls.single.data['date'], '2026-08-22');
    });

    test('[INV-TIME-003] refuses to construct a saver without a loaded day',
        () {
      final api = _ApiPostRecorder();
      final queue = _RecordingQueue();

      expect(
        () => _buildService(
          api: api,
          queue: queue,
          isOnline: true,
          loadedCalendarDay: '',
        ),
        throwsArgumentError,
      );
      expect(api.calls, isEmpty);
      expect(queue.calls, isEmpty);
    });
  });

  // ---------------------------------------------------------------------------
  // save() — connectivity drop → offline fallback (ONLY a true network error)
  // ---------------------------------------------------------------------------
  group('AttendanceSaveService.save — connectivity drop → offline fallback',
      () {
    test('[R101 dispose regression] fallback never re-reads disposed identity',
        () async {
      var disposed = false;
      var tenantReads = 0;
      var userReads = 0;
      final queue = _RecordingQueue();
      final service = AttendanceSaveService.withDeps(
        apiPost: (_, __) async {
          disposed = true;
          throw _connectionError();
        },
        isOnline: () => true,
        enqueueSync: queue.enqueue,
        tenantIdProvider: () {
          tenantReads++;
          if (disposed) throw StateError('disposed tenant read');
          return 'tenant-before-dispose';
        },
        userIdProvider: () {
          userReads++;
          if (disposed) throw StateError('disposed user read');
          return 'teacher-before-dispose';
        },
        loadedCalendarDay: kCalendarDay,
      );

      final result = await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: 'late', kS2: 'present', kS3: 'absent'},
      );

      expect(result.success, isTrue);
      expect(result.savedOffline, isTrue);
      expect(tenantReads, 1);
      expect(userReads, 1);
      expect(queue.calls, hasLength(1));
      expect(queue.calls.single.tenantId, 'tenant-before-dispose');
      expect(queue.calls.single.userId, 'teacher-before-dispose');
      expect(queue.calls.single.data['entries'], hasLength(3));
    });

    test('falls back to queue when the API call is a connectivity error',
        () async {
      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final queue = _RecordingQueue();
      final service = _buildService(api: api, queue: queue, isOnline: true);

      final result = await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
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
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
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
        await manager.enqueue(
          makeOp(
            id: 'op-$i',
            entityId: 'entity-$i',
            userId: 'teacher-a',
          ),
        );
      }

      final api = _ApiPostRecorder()..throwOnCall = _connectionError();
      final service = AttendanceSaveService.withDeps(
        apiPost: api.call,
        isOnline: () => true,
        enqueueSync: manager.enqueue,
        tenantIdProvider: () => 'tenant-1',
        userIdProvider: () => 'teacher-a',
        loadedCalendarDay: kCalendarDay,
      );

      final result = await service.save(
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
      );

      expect(result.success, isFalse);
      expect(
        result.errorMessage,
        contains('Reconnect to sync or resolve retained conflicts'),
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
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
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
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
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
        classId: kClass,
        students: _students,
        attendance: const {kS1: true, kS2: false, kS3: false},
      );

      expect(result.success, isFalse);
      expect(result.savedOffline, isFalse);
      expect(queue.calls, isEmpty);
    });
  });
}
