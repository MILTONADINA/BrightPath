import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/grades/data/grade_scale_cache.dart';
import 'package:brightpath/features/grades/data/grade_scale_loader.dart';
import 'package:brightpath/features/grades/models/grade_scale.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

class _ScaleApi extends ApiClient {
  _ScaleApi(this.payload) : super(storage: FakeSecureStorage());

  dynamic payload;
  Object? failure;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (failure != null) throw failure!;
    // The EFFECTIVE ladder, not the editor row: /grading/scale serves the
    // system_type='letter' grading system, while the server stamps letters
    // from the is_active + is_default one. Two different rows on some tenants.
    expect(path, '/grading/scale/effective');
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: payload as T?,
    );
  }
}

void main() {
  late AppDatabase database;
  late GradeScaleCache cache;

  setUp(() {
    database = AppDatabase(NativeDatabase.memory());
    cache = GradeScaleCache(
      database.gradesDao,
      tenantId: 'tenant-1',
      userId: 'teacher-1',
    );
  });

  tearDown(() => database.close());

  test('loads and caches the tenant scale from the canonical endpoint',
      () async {
    final api = _ScaleApi({
      'success': true,
      'data': [
        {'grade': 'A', 'min_score': 85},
        {'grade': 'B', 'min_score': 70},
        {'grade': 'F', 'min_score': 0},
      ],
    });

    final online = await loadGradeScaleOfflineFirst(
      api: api,
      cache: cache,
      isOnline: true,
    );
    expect(
      gradeForMarks(marks: 75, maxMarks: 100, bands: online),
      'B',
    );

    api.failure = DioException(
      requestOptions: RequestOptions(path: '/grading/scale/effective'),
      type: DioExceptionType.connectionError,
    );
    final offline = await loadGradeScaleOfflineFirst(
      api: api,
      cache: cache,
      isOnline: false,
    );
    expect(
      gradeForMarks(marks: 75, maxMarks: 100, bands: offline),
      'B',
    );
  });

  test('an authoritative empty scale uses and caches the backend default',
      () async {
    final api = _ScaleApi(<Map<String, dynamic>>[]);
    final scale = await loadGradeScaleOfflineFirst(
      api: api,
      cache: cache,
      isOnline: true,
    );

    expect(gradeForMarks(marks: 75, maxMarks: 100, bands: scale), 'C');
    expect(await cache.read(), hasLength(defaultGradeScaleBands.length));
  });

  test('malformed non-empty scale never becomes an over-broad default',
      () async {
    final api = _ScaleApi([
      {'grade': '', 'min_score': 'not-a-number'},
    ]);
    await expectLater(
      loadGradeScaleOfflineFirst(api: api, cache: cache, isOnline: true),
      throwsA(isA<FormatException>()),
    );
  });

  test('one malformed band rejects the whole scale instead of changing it',
      () async {
    final api = _ScaleApi([
      {'grade': 'A', 'min_score': 85},
      {'grade': '', 'min_score': 'not-a-number'},
    ]);

    await expectLater(
      loadGradeScaleOfflineFirst(api: api, cache: cache, isOnline: true),
      throwsA(isA<FormatException>()),
    );
  });

  test('an online server error never hides behind a stale scale', () async {
    await cache.write(defaultGradeScaleBands);
    final api = _ScaleApi(null)
      ..failure = DioException(
        requestOptions: RequestOptions(path: '/grading/scale/effective'),
        response: Response<void>(
          requestOptions: RequestOptions(path: '/grading/scale/effective'),
          statusCode: 500,
        ),
        type: DioExceptionType.badResponse,
      );

    await expectLater(
      loadGradeScaleOfflineFirst(api: api, cache: cache, isOnline: true),
      throwsA(isA<DioException>()),
    );
  });
}
