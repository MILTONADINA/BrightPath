import 'dart:async';

import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/snapshot_materialization_limit.dart';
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
    if (path == '/attendance/markable-classes') {
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: <String, dynamic>{
          'success': true,
          'data': <String, dynamic>{
            'pagination': 'LIVE_KEYSET',
            'data': [
              {'id': 'class-1'},
              {'id': 'class-2'},
            ],
            'meta': {'hasMore': false, 'nextCursor': null},
          },
        } as T,
      );
    }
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

class _DelayedClassesApiClient extends ApiClient {
  _DelayedClassesApiClient() : super(storage: FakeSecureStorage());

  final started = Completer<void>();
  final release = Completer<void>();

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    if (path == '/classes') {
      if (!started.isCompleted) started.complete();
      await release.future;
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: {
          'data': [
            {'id': 'class-late', 'name': 'Late response'},
          ],
          'meta': {'hasMore': false},
        } as T,
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <String, dynamic>{
        'success': true,
        'data': <String, dynamic>{
          'pagination': 'LIVE_KEYSET',
          'data': [
            {'id': 'class-late'},
          ],
          'meta': {'hasMore': false, 'nextCursor': null},
        },
      } as T,
    );
  }
}

void main() {
  test('loads every class page before replacing the offline snapshot',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _PagedClassesApiClient();

    final rows = await loadClassesOfflineFirst(
      api: api,
      dao: db.classesDao,
      tenantId: 'tenant-a',
      userId: 'user-a',
      maxRows: 2,
    );

    expect(api.requestedPages, [1, 2]);
    expect(rows.map((row) => row['id']), ['class-1', 'class-2']);
    expect(
      (await readCachedClasses(db.classesDao, 'tenant-a', userId: 'user-a'))
          .map((row) => row['id']),
      ['class-1', 'class-2'],
    );
  });

  test('fails instead of caching a class-directory prefix over its ceiling',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    await expectLater(
      loadClassesOfflineFirst(
        api: _PagedClassesApiClient(),
        dao: db.classesDao,
        tenantId: 'tenant-a',
        userId: 'user-a',
        maxRows: 1,
      ),
      throwsA(
        isA<SnapshotMaterializationLimitExceeded>()
            .having((error) => error.maxRows, 'maxRows', 1)
            .having((error) => error.attemptedRows, 'attemptedRows', 2),
      ),
    );
    expect(
      await readCachedClasses(db.classesDao, 'tenant-a', userId: 'user-a'),
      isEmpty,
    );
  });

  test('partitions class authority by user and organization without eviction',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);

    await cacheClassRows(
      db.classesDao,
      'tenant-a',
      const [
        {'id': 'class-a', 'name': 'School A'},
      ],
      userId: 'user-a',
      organizationId: 'school-a',
    );
    await cacheClassRows(
      db.classesDao,
      'tenant-a',
      const [
        {'id': 'class-b', 'name': 'School B'},
      ],
      userId: 'user-b',
      organizationId: 'school-b',
    );

    expect(
      (await readCachedClasses(
        db.classesDao,
        'tenant-a',
        userId: 'user-a',
        organizationId: 'school-a',
      ))
          .map((row) => row['id']),
      ['class-a'],
    );
    expect(
      (await readCachedClasses(
        db.classesDao,
        'tenant-a',
        userId: 'user-b',
        organizationId: 'school-b',
      ))
          .map((row) => row['id']),
      ['class-b'],
    );
    expect(
      await readCachedClasses(
        db.classesDao,
        'tenant-a',
        userId: 'user-a',
        organizationId: 'school-b',
      ),
      isEmpty,
    );
  });

  test('a response landing after logout cannot repopulate the scoped cache',
      () async {
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final api = _DelayedClassesApiClient();
    var requestIsCurrent = true;

    final load = loadClassesOfflineFirst(
      api: api,
      dao: db.classesDao,
      tenantId: 'tenant-a',
      userId: 'user-a',
      organizationId: 'school-a',
      requestIsCurrent: () => requestIsCurrent,
    );
    await api.started.future;
    requestIsCurrent = false;
    api.release.complete();
    await load;

    expect(
      await readCachedClasses(
        db.classesDao,
        'tenant-a',
        userId: 'user-a',
        organizationId: 'school-a',
      ),
      isEmpty,
    );
  });
}
