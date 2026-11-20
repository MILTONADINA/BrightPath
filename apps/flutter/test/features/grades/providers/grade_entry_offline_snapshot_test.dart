import 'package:brightpath/core/offline/native_offline_admission.dart';
import '../../../helpers/offline_admission_fixtures.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../../core/offline/sync_service_test_helpers.dart';
import '../../../helpers/fake_secure_storage.dart';

const _classId = '11111111-1111-4111-8111-111111111111';
const _assessmentId = '22222222-2222-4222-8222-222222222222';
const _subjectId = '33333333-3333-4333-8333-333333333333';
const _termId = '44444444-4444-4444-8444-444444444444';
const _studentId = '55555555-5555-4555-8555-555555555555';
const _sectionId = '66666666-6666-4666-8666-666666666666';

class _SnapshotAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: '77777777-7777-4777-8777-777777777777',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-07-31T00:00:00Z',
        ),
        roles: ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

class _SnapshotApi extends ApiClient {
  _SnapshotApi() : super(storage: FakeSecureStorage());

  bool offline = false;
  bool denied = false;
  String marks = '37.00';
  String updatedAt = '2026-07-30T10:00:00.000Z';
  final List<Map<String, dynamic>> posts = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (offline) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
    }
    if (denied && path == '/grades/assessments/list') {
      final request = RequestOptions(path: path);
      throw DioException(
        requestOptions: request,
        response: Response<dynamic>(
          requestOptions: request,
          statusCode: 403,
        ),
        type: DioExceptionType.badResponse,
      );
    }
    final data = switch (path) {
      '/grading/scale/effective' => <Map<String, dynamic>>[],
      '/grades/assessments/list' => [
          {
            'id': _assessmentId,
            'name': 'Midterm',
            'max_marks': 50,
            'class_section_id': _classId,
            'subject_id': _subjectId,
            'term_id': _termId,
          },
        ],
      '/grades' => {
          'data': [
            {
              'student_id': _studentId,
              'marks_obtained': marks,
              'remarks': 'Good work',
              'updated_at': updatedAt,
            },
          ],
          'meta': {'hasMore': false},
        },
      '/students' => [
          {
            'id': _studentId,
            'first_name': 'Ada',
            'last_name': 'Lovelace',
            'admission_number': 'ADM-1',
            'student_enrollments': [
              {
                'term_id': _termId,
                'class_sections': {
                  'id': _sectionId,
                  'classes': {'id': _classId},
                },
              },
            ],
          },
        ],
      '/teacher/assessments/$_assessmentId/roster' => {
          'data': {
            'students': [
              {
                'student_id': _studentId,
                'name': 'Ada Lovelace',
                'admission_number': 'ADM-1',
                'class_section_id': _sectionId,
              },
            ],
            'hasMore': false,
            'nextCursor': null,
          },
        },
      _ => throw StateError('Unexpected GET $path'),
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    if (offline) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
    }
    final payload = Map<String, dynamic>.from(data as Map);
    posts.add(payload);
    marks = payload['marks_obtained'].toString();
    updatedAt = '2026-07-30T10:05:00.000Z';
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

ProviderContainer _container({
  required _SnapshotApi api,
  required AppDatabase database,
  required SyncQueueManager queue,
  required bool online,
}) {
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      gradesDaoProvider.overrideWithValue(database.gradesDao),
      isOnlineProvider.overrideWithValue(online),
      syncQueueProvider.overrideWithValue(queue),
      offlineQueueGateProvider.overrideWithValue(admitAllOfflineGate()),
      authProvider.overrideWith(_SnapshotAuth.new),
    ],
  );
  container.listen(gradeEntryProvider, (_, __) {}, fireImmediately: true);
  return container;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('online grade entry snapshot survives a cold offline provider restart',
      () async {
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);
    final api = _SnapshotApi();
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();

    final online = _container(
      api: api,
      database: database,
      queue: queue,
      online: true,
    );
    await online.read(gradeEntryProvider.notifier).loadAssessments(_classId);
    await online
        .read(gradeEntryProvider.notifier)
        .selectAssessment(_assessmentId);
    expect(online.read(gradeEntryProvider).entries.single.marksObtained, 37);
    online.dispose();

    api.offline = true;
    final offline = _container(
      api: api,
      database: database,
      queue: queue,
      online: false,
    );
    addTearDown(offline.dispose);
    final notifier = offline.read(gradeEntryProvider.notifier);
    await notifier.loadAssessments(_classId);
    await notifier.selectAssessment(_assessmentId);

    final restored = offline.read(gradeEntryProvider);
    expect(restored.error, isNull);
    expect(restored.assessments.single.id, _assessmentId);
    expect(restored.entries.single.studentName, 'Ada Lovelace');
    expect(restored.entries.single.marksObtained, 37);

    notifier.updateMarks(_studentId, 42);
    expect(await notifier.saveGrades(), isTrue);
    final pending = queue.pending.single;
    expect(pending.data['class_section_id'], _sectionId);
    expect(
      pending.data['_base_updated_at'],
      '2026-07-30T10:00:00.000Z',
    );

    final reopened = _container(
      api: api,
      database: database,
      queue: queue,
      online: false,
    );
    addTearDown(reopened.dispose);
    final reopenedNotifier = reopened.read(gradeEntryProvider.notifier);
    await reopenedNotifier.loadAssessments(_classId);
    await reopenedNotifier.selectAssessment(_assessmentId);

    final reopenedEntries = reopened.read(gradeEntryProvider).entries;
    expect(reopenedEntries, isNotEmpty);
    expect(reopenedEntries.single.marksObtained, 42);
  });

  test('an explicit grade authorization denial never falls back to cache',
      () async {
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);
    final api = _SnapshotApi();
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final seed = _container(
      api: api,
      database: database,
      queue: queue,
      online: true,
    );
    await seed.read(gradeEntryProvider.notifier).loadAssessments(_classId);
    expect(seed.read(gradeEntryProvider).assessments, isNotEmpty);
    seed.dispose();

    api.denied = true;
    final denied = _container(
      api: api,
      database: database,
      queue: queue,
      online: true,
    );
    addTearDown(denied.dispose);
    await denied.read(gradeEntryProvider.notifier).loadAssessments(_classId);

    expect(denied.read(gradeEntryProvider).error, isNotNull);
    expect(denied.read(gradeEntryProvider).assessments, isEmpty);
  });

  test(
      '[R101 grade base preservation] an accepted base and mark survive an '
      'offline provider restart', () async {
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);
    final api = _SnapshotApi();
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    final online = _container(
      api: api,
      database: database,
      queue: queue,
      online: true,
    );
    final notifier = online.read(gradeEntryProvider.notifier);
    await notifier.loadAssessments(_classId);
    await notifier.selectAssessment(_assessmentId);
    notifier.updateMarks(_studentId, 41);

    expect(await notifier.saveGrades(), isTrue);
    expect(api.posts, hasLength(1));
    expect(api.posts.single['student_id'], _studentId);
    expect(
      api.posts.single['_base_updated_at'],
      '2026-07-30T10:00:00.000Z',
    );
    online.dispose();

    api.offline = true;
    final offline = _container(
      api: api,
      database: database,
      queue: queue,
      online: false,
    );
    addTearDown(offline.dispose);
    final reopened = offline.read(gradeEntryProvider.notifier);
    await reopened.loadAssessments(_classId);
    await reopened.selectAssessment(_assessmentId);
    final restored = offline.read(gradeEntryProvider).entries;
    expect(restored, hasLength(1));
    expect(restored.single.studentId, _studentId);
    expect(restored.single.marksObtained, 41);

    reopened.updateMarks(_studentId, 43);
    expect(await reopened.saveGrades(), isTrue);
    expect(queue.pending, hasLength(1));
    expect(
      queue.pending.single.data['_base_updated_at'],
      '2026-07-30T10:05:00.000Z',
    );
    expect(queue.pending.single.data['marks_obtained'], 43);
  });
}
