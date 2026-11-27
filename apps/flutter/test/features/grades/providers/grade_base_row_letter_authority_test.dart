// R121 — a tenant's grading scale is the ONLY authority for the letter shown
// on a grade that already exists server-side.
//
// A school configures A >= 80 (or labels such as 'D1'/'Dist'). The teacher
// reopens an assessment whose grades are recorded. The pre-filled rows must
// show the letter the school's scale assigned and the server stored — not one
// recomputed locally from the global A-F ladder (which turns 82% into 'B').
// The same letter is what gets persisted into the offline snapshot, so a
// fabricated one is re-displayed on every later offline open.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/cache_refresh_contract.dart';
import 'package:brightpath/features/grades/data/grade_entry_snapshot_cache.dart';
import 'package:brightpath/features/grades/models/grade_entry.dart';
import 'package:brightpath/features/grades/providers/grade_base_versions.dart';
import 'package:brightpath/features/grades/providers/grade_committed_base_refresh.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';

const _studentId = '11111111-1111-4111-8111-111111111111';

/// `GET /grades` as the backend serves it: the stored tenant-scale letter
/// travels with the marks it was assigned to.
Map<String, dynamic> _gradesResponse({
  required num marks,
  required String? letter,
}) =>
    {
      'data': [
        {
          'student_id': _studentId,
          'marks_obtained': marks.toStringAsFixed(2),
          'remarks': 'server remark',
          'letter_grade': letter,
          'updated_at': '2026-08-21T09:00:00.000Z',
        },
      ],
      'meta': {'hasMore': false},
    };

class _StaticGradeApi extends ApiClient {
  _StaticGradeApi(this._body) : super(storage: FakeSecureStorage());

  final Map<String, dynamic> _body;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async =>
      Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: _body as T,
      );
}

GradeEntryModel _rosterRow() => GradeEntryModel(
      studentId: _studentId,
      studentName: 'Amina Njeri',
      admissionNumber: 'ADM-1',
      maxMarks: 100,
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('base versions carry the tenant-scale letter the server stored',
      () async {
    final api = _StaticGradeApi(_gradesResponse(marks: 82, letter: 'D1'));

    final versions = await fetchGradeBaseVersions(api, 'assessment-1');

    expect(versions, isNotNull);
    expect(versions![_studentId]?.marks, 82);
    expect(versions[_studentId]?.letterGrade, 'D1');
  });

  test('reopened rows show the school letter, not the global A-F ladder',
      () async {
    final entries = [_rosterRow()];

    hydrateEntriesWithBaseRows(entries, {
      _studentId: const GradeBaseRow(
        updatedAt: '2026-08-21T09:00:00.000Z',
        marks: 82,
        remarks: 'server remark',
        // The school's scale starts A at 80; the global ladder would say 'B'.
        letterGrade: 'A',
      ),
    });

    expect(entries.single.marksObtained, 82);
    expect(entries.single.remarks, 'server remark');
    expect(entries.single.letterGrade, 'A');
  });

  test('a server row with no stored letter is not given an invented one', () {
    final entries = [_rosterRow()];

    hydrateEntriesWithBaseRows(entries, {
      _studentId: const GradeBaseRow(
        updatedAt: '2026-08-21T09:00:00.000Z',
        marks: 82,
      ),
    });

    expect(entries.single.marksObtained, 82);
    expect(entries.single.letterGrade, isNull);
  });

  test('the offline snapshot keeps the server letter after a commit refresh',
      () async {
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);
    final cache = GradeEntrySnapshotCache(
      database.gradesDao,
      tenantId: 'tenant-a',
      userId: 'teacher-a',
    );
    final token = beginScopedCacheLoad(
      'grade-entry:tenant-a:teacher-a:class-a:assessment-a',
    );
    addTearDown(token.invalidate);

    final result = await refreshCommittedGradeBases(
      api: _StaticGradeApi(_gradesResponse(marks: 82, letter: 'Dist')),
      cache: cache,
      classId: 'class-a',
      assessmentId: 'assessment-a',
      committedStudentIds: const {_studentId},
      rosterEntries: [_rosterRow()],
      sectionByStudent: const {_studentId: 'section-a'},
      loadToken: token,
    );

    expect(result.success, isTrue);
    expect(result.baseVersions?[_studentId]?.letterGrade, 'Dist');

    // What a later OFFLINE open of this assessment renders.
    final stored = await cache.readSnapshot('class-a', 'assessment-a', 100);
    expect(stored!.entries.single.marksObtained, 82);
    expect(stored.entries.single.letterGrade, 'Dist');
    expect(stored.baseVersions[_studentId]?.letterGrade, 'Dist');
  });
}
