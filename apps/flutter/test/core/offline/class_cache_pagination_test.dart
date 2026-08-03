import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/class_cache.dart';

import '../../helpers/fake_secure_storage.dart';

class _PagedClassesApiClient extends ApiClient {
  _PagedClassesApiClient() : super(storage: FakeSecureStorage());

  final requestedPages = <int>[];

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    final page = queryParameters?['page'] as int? ?? 1;
    requestedPages.add(page);
    final body = switch (page) {
      1 => {
          'data': [
            {'id': 'class-1', 'name': 'Form 1'},
          ],
          'meta': {'hasMore': true},
        },
      2 => {
          'data': [
            {'id': 'class-2', 'name': 'Form 2'},
          ],
          'meta': {'hasMore': false},
        },
      _ => throw StateError('unexpected page $page'),
    };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: body as T,
    );
  }
}

void main() {
  test('loads every class page before replacing the offline snapshot', () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _PagedClassesApiClient();

    final rows = await loadClassesOfflineFirst(
      api: api,
      dao: db.classesDao,
      tenantId: 'tenant-a',
    );

    expect(api.requestedPages, [1, 2]);
    expect(rows.map((row) => row['id']), ['class-1', 'class-2']);
    expect(
      (await readCachedClasses(db.classesDao, 'tenant-a'))
          .map((row) => row['id']),
      ['class-1', 'class-2'],
    );
  });
}
