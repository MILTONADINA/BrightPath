import 'dart:async';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/cache_refresh_contract.dart';
import 'package:brightpath/features/grades/data/grade_entry_snapshot_cache.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/providers/grade_committed_base_refresh.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';

const _studentId = '11111111-1111-4111-8111-111111111111';

class _ControlledGradeApi extends ApiClient {
  _ControlledGradeApi() : super(storage: FakeSecureStorage());

  final requests = <Completer<dynamic>>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final response = Completer<dynamic>();
    requests.add(response);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: await response.future as T,
    );
  }
}

Map<String, dynamic> _gradeResponse(String version, num marks) => {
      'data': [
        {
          'student_id': _studentId,
          'marks_obtained': marks.toString(),
          'remarks': 'server-$marks',
          'updated_at': version,
        },
      ],
      'meta': {'hasMore': false},
    };

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('[R101 grade preservation] a superseded base refresh is discarded',
      () async {
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);
    final cache = GradeEntrySnapshotCache(
      database.gradesDao,
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    );
    final api = _ControlledGradeApi();
    final roster = [
      GradeEntryModel(
        studentId: _studentId,
        studentName: 'Tagged Learner',
        admissionNumber: 'TAG-1',
        marksObtained: 75,
        maxMarks: 100,
      ),
    ];
    const scope = 'grade-entry:tenant-a:teacher-a:class-a:assessment-a';
    final olderToken = beginScopedCacheLoad(scope);
    final older = refreshCommittedGradeBases(
      api: api,
      cache: cache,
      classId: 'class-a',
      assessmentId: 'assessment-a',
      committedStudentIds: const {_studentId},
      rosterEntries: roster,
      sectionByStudent: const {_studentId: 'section-a'},
      loadToken: olderToken,
    );
    await Future<void>.delayed(Duration.zero);
    expect(api.requests, hasLength(1));

    final newerToken = beginScopedCacheLoad(scope);
    final newer = refreshCommittedGradeBases(
      api: api,
      cache: cache,
      classId: 'class-a',
      assessmentId: 'assessment-a',
      committedStudentIds: const {_studentId},
      rosterEntries: roster,
      sectionByStudent: const {_studentId: 'section-a'},
      loadToken: newerToken,
    );
    await Future<void>.delayed(Duration.zero);
    expect(api.requests, hasLength(2));

    api.requests[1].complete(
      _gradeResponse('2026-08-14T12:02:00.000Z', 82),
    );
    expect((await newer).success, isTrue);
    api.requests[0].complete(
      _gradeResponse('2026-08-14T12:01:00.000Z', 75),
    );
    expect((await older).superseded, isTrue);

    final stored = await cache.readSnapshot('class-a', 'assessment-a', 100);
    expect(stored, isNotNull);
    expect(stored!.entries, hasLength(1));
    expect(stored.entries.single.studentName, 'Tagged Learner');
    expect(stored.entries.single.marksObtained, 82);
    expect(stored.baseVersions, hasLength(1));
    expect(
      stored.baseVersions[_studentId]?.updatedAt,
      '2026-08-14T12:02:00.000Z',
    );
    olderToken.invalidate();
    newerToken.invalidate();
  });
}
