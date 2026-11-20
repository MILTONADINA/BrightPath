// test/features/grades/providers/grade_entry_provider_live_connectivity_test.dart
//
// R7-21 regression: GradeEntryNotifier must read connectivity LIVE at save
// time, not capture a frozen `isOnline` snapshot at build(). Before the fix,
// `_isOnline = ref.read(isOnlineProvider)` was captured once in build() and the
// save service was wired with `isOnline: () => _isOnline` — so a connectivity
// change while the grade screen was open misrouted the save (online→offline
// queue) and showed a misleading "saved offline" banner.
//
// This test opens the screen OFFLINE (so the old frozen snapshot = false), then
// brings connectivity back ONLINE before calling saveGrades(). With the fix the
// save POSTs to the network (savedOffline=false, nothing queued); with the old
// frozen capture it would have routed to the offline queue instead — so this
// test FAILS without the fix.

import 'dart:async';

import 'package:brightpath/offline/offline_copy.dart';

import 'package:dio/dio.dart';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/offline/offline_copy.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/models/grade_scale.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';

import '../../../helpers/fake_auth_notifier.dart';
import '../../../helpers/fake_secure_storage.dart';

/// Fake ApiClient: canned GETs keyed by path substring, records POSTs.
class _FakeApiClient extends ApiClient {
  _FakeApiClient() : super(storage: FakeSecureStorage());

  final Map<String, dynamic> getResponses = {};
  final List<({String path, dynamic data})> posts = [];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    dynamic data;
    for (final entry in getResponses.entries) {
      if (path.contains(entry.key)) {
        data = entry.value;
        break;
      }
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T?,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }

  @override
  Future<Response<void>> bulkUpsertGrades(List<CreateGradeDto> grades) async {
    const path = '/grades/bulk-upsert';
    posts.add((path: path, data: grades));
    getResponses['/grades'] = {
      'data': [
        for (final grade in grades)
          {
            'student_id': grade.studentId,
            'marks_obtained': grade.marksObtained.toString(),
            'remarks': grade.remarks,
            'updated_at': '2026-08-14T12:00:01.000Z',
          },
      ],
      'meta': {'hasMore': false},
    };
    return Response<void>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

// Real UUIDs — the offline save path refuses non-UUID FK/student ids
// (poison-op guard mirroring SyncPushGradeDto's @IsUUID).
const kStu1 = '11111111-1111-4111-8111-111111111111';
const kSubj = '44444444-4444-4444-8444-444444444444';
const kSec = '55555555-5555-4555-8555-555555555555';
const kTerm = '66666666-6666-4666-8666-666666666666';
const kAssess = '77777777-7777-4777-8777-777777777777';
const kClass = '88888888-8888-4888-8888-888888888888';

/// The real bodies this screen reads.
///
/// `GET /grading/scale` (GradesGradingScaleController -> getScale) returns a
/// bare `GradeScaleBand[]` that the global ResponseInterceptor wraps as
/// `{success, data}`; `GET /grades` (GradesReadController.findAll) returns the
/// service's `{data, meta}` page which the interceptor wraps again, so its rows
/// live at `data.data`. Neither endpoint has ever answered with a null body —
/// an assessment nobody has graded yet answers with an EMPTY page.
final Map<String, dynamic> _gradingScaleResponse = {
  'success': true,
  'data': [for (final band in defaultGradeScaleBands) band.toJson()],
  'meta': {'total': defaultGradeScaleBands.length},
};

Map<String, dynamic> _gradesPage(List<Map<String, dynamic>> rows) => {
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

Map<String, dynamic> _studentRow() => {
      'id': kStu1,
      'first_name': 'Alice',
      'last_name': 'Learner',
      'student_enrollments': [
        {
          'term_id': kTerm,
          'class_sections': {
            'id': kSec,
            'classes': {'id': kClass, 'name': 'Grade 5'},
          },
        },
      ],
    };

Map<String, dynamic> _assessmentRoster() => {
      'data': {
        'students': [
          {
            'student_id': kStu1,
            'name': 'Alice Learner',
            'class_section_id': kSec,
          },
        ],
        'hasMore': false,
        'nextCursor': null,
      },
    };

class _FakeAuthNotifier extends FakeAuthNotifier {
  _FakeAuthNotifier()
      : super(
          fakeRoles: const ['teacher'],
          fakeUserId: 'grade-connectivity-test-user',
        );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
      'connectivity flips offline→online before save → routes ONLINE '
      '(live read, not frozen snapshot)', () async {
    final api = _FakeApiClient();
    // A real assessment carries the FK ids the offline replay would need; this
    // proves the save is NOT taking the offline branch (which would queue ops).
    api.getResponses['/grades/assessments'] = [
      {
        'id': kAssess,
        'name': 'Midterm',
        'max_marks': 100,
        'subject_id': kSubj,
        'term_id': kTerm,
        'class_section_id': kClass,
      },
    ];
    api.getResponses['/students'] = [_studentRow()];
    api.getResponses['/teacher/assessments'] = _assessmentRoster();
    // Insertion order matters: this fake matches by substring, so the broader
    // '/grades' key must come after '/grades/assessments'.
    api.getResponses['/grades'] = _gradesPage(const []);
    api.getResponses['/grading/scale/effective'] = _gradingScaleResponse;

    final queue = SyncQueueManager(storage: FakeSecureStorage());
    await queue.init();
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    // Controllable connectivity stream — drives isOnlineProvider live.
    final connectivity = StreamController<bool>.broadcast();

    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        appDatabaseProvider.overrideWithValue(db),
        connectivityProvider.overrideWith((ref) => connectivity.stream),
        syncQueueProvider.overrideWithValue(queue),
        authProvider.overrideWith(_FakeAuthNotifier.new),
      ],
    );
    addTearDown(() {
      container.dispose();
      connectivity.close();
    });

    // Keep the connectivity StreamProvider live so stream emissions propagate.
    container.listen<AsyncValue<bool>>(connectivityProvider, (_, __) {});

    // 1) Open the screen OFFLINE: emit false and let isOnlineProvider settle.
    connectivity.add(false);
    await Future<void>.delayed(Duration.zero);
    expect(container.read(isOnlineProvider), isFalse);

    // Build the notifier WHILE offline (this is where the old code froze the
    // snapshot to false). Keep it alive across the async gaps (autoDispose).
    final notifier = container.read(gradeEntryProvider.notifier);
    container.listen(gradeEntryProvider, (_, __) {});
    await notifier.loadAssessments(kClass);
    await notifier.selectAssessment(kAssess);
    notifier.updateMarks(kStu1, 80);

    // 2) Connectivity RETURNS before the teacher hits Save.
    connectivity.add(true);
    await Future<void>.delayed(Duration.zero);
    expect(container.read(isOnlineProvider), isTrue);

    // 3) Save. With the live read the save goes over the network.
    final ok = await notifier.saveGrades();

    expect(ok, isTrue);
    final state = container.read(gradeEntryProvider);
    // The crux: NOT a misleading "saved offline".
    expect(
      state.savedOffline,
      isFalse,
      reason: 'live connectivity read should route the save online',
    );
    // The POST actually happened and nothing was queued.
    expect(api.posts, hasLength(1));
    expect(api.posts.single.path, '/grades/bulk-upsert');
    expect(queue.pendingCount, 0);
  });

  test(
      'connectivity flips online→offline before save → routes OFFLINE '
      '(live read)', () async {
    final api = _FakeApiClient();
    api.getResponses['/grades/assessments'] = [
      {
        'id': kAssess,
        'name': 'Midterm',
        'max_marks': 100,
        'subject_id': kSubj,
        'term_id': kTerm,
        'class_section_id': kClass,
      },
    ];
    api.getResponses['/students'] = [_studentRow()];
    api.getResponses['/teacher/assessments'] = _assessmentRoster();
    // Insertion order matters: this fake matches by substring, so the broader
    // '/grades' key must come after '/grades/assessments'.
    api.getResponses['/grades'] = _gradesPage(const []);
    api.getResponses['/grading/scale/effective'] = _gradingScaleResponse;

    final queue = SyncQueueManager(storage: FakeSecureStorage());
    await queue.init();
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final connectivity = StreamController<bool>.broadcast();

    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        appDatabaseProvider.overrideWithValue(db),
        connectivityProvider.overrideWith((ref) => connectivity.stream),
        syncQueueProvider.overrideWithValue(queue),
        authProvider.overrideWith(_FakeAuthNotifier.new),
      ],
    );
    addTearDown(() {
      container.dispose();
      connectivity.close();
    });

    container.listen<AsyncValue<bool>>(connectivityProvider, (_, __) {});

    // Open ONLINE (old code would freeze true), then go OFFLINE before save.
    connectivity.add(true);
    await Future<void>.delayed(Duration.zero);
    expect(container.read(isOnlineProvider), isTrue);

    final notifier = container.read(gradeEntryProvider.notifier);
    container.listen(gradeEntryProvider, (_, __) {});
    await notifier.loadAssessments(kClass);
    await notifier.selectAssessment(kAssess);
    notifier.updateMarks(kStu1, 80);

    connectivity.add(false);
    await Future<void>.delayed(Duration.zero);
    expect(container.read(isOnlineProvider), isFalse);

    final ok = await notifier.saveGrades();

    // Live read sees the device is offline now: the save is refused (feature
    // 39 FR-003: no generic grade write is queued) and no network POST is
    // attempted, so the stale "online" value was not used.
    expect(ok, isFalse);
    final state = container.read(gradeEntryProvider);
    expect(state.savedOffline, isFalse);
    expect(state.error, kExplicitOfflineMessage);
    expect(api.posts, isEmpty);
    expect(queue.pendingCount, 0);
  });
}
