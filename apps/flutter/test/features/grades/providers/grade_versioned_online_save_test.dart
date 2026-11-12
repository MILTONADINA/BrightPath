import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/features/grades/providers/grade_versioned_online_save.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../../helpers/fake_secure_storage.dart';

const _studentA = '11111111-1111-4111-8111-111111111111';
const _studentB = '22222222-2222-4222-8222-222222222222';
const _subject = '33333333-3333-4333-8333-333333333333';
const _assessment = '44444444-4444-4444-8444-444444444444';
const _section = '55555555-5555-4555-8555-555555555555';
const _term = '66666666-6666-4666-8666-666666666666';

class _DropSecondApi extends ApiClient {
  _DropSecondApi() : super(storage: FakeSecureStorage());

  final posts = <Map<String, dynamic>>[];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(Map<String, dynamic>.from(data as Map));
    if (posts.length == 2) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

void main() {
  test('a mid-batch network drop queues only the unresolved versioned rows',
      () async {
    final api = _DropSecondApi();
    final queued = <SyncOperation>[];
    final result = await saveVersionedGradesOnline(
      api: api,
      enqueueSync: (operations) async => queued.addAll(operations),
      tenantId: 'tenant-1',
      userId: 'teacher-1',
      payload: {
        'subject_id': _subject,
        'assessment_id': _assessment,
        'term_id': _term,
        'grades': [
          {
            'student_id': _studentA,
            'class_section_id': _section,
            'marks_obtained': 70,
            'max_marks': 100,
            'base_updated_at': '2026-08-01T10:00:00.000Z',
          },
          {
            'student_id': _studentB,
            'class_section_id': _section,
            'marks_obtained': 80,
            'max_marks': 100,
            'base_updated_at': '2026-08-01T10:00:00.000Z',
          },
        ],
      },
    );

    expect(api.posts, hasLength(2));
    expect(result.success, isTrue);
    expect(result.savedOffline, isTrue);
    expect(result.acceptedStudentIds, {_studentA, _studentB});
    expect(queued, hasLength(1));
    expect(queued.single.data['student_id'], _studentB);
    expect(
      queued.single.data['_base_updated_at'],
      '2026-08-01T10:00:00.000Z',
    );
  });
}
