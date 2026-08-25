// test/features/clinic/student_lookup_service_test.dart
//
// Unit tests for the student typeahead behind the clinic-visit form.
// The lookup exists to resolve free text → a real students.id UUID before a
// visit can be saved or queued offline (the poison-op fix), so the critical
// contracts are: only UUID-bearing rows become options, online results are
// cached for offline point-of-care reuse, and the lookup distinguishes a
// genuine empty result from a response/cache failure it could not establish.

import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/clinic/data/student_lookup_service.dart';
import 'package:brightpath/features/clinic/data/student_option.dart';
import 'package:brightpath/shared/utils/uuid_validation.dart';

const _uuidA = 'aaaaaaaa-1111-4111-8111-111111111111';
const _uuidB = 'bbbbbbbb-2222-4222-8222-222222222222';

Map<String, dynamic> _row(String id, String first, String last, String adm) =>
    {'id': id, 'first_name': first, 'last_name': last, 'admission_number': adm};

void main() {
  group('isUuid', () {
    test('accepts canonical UUIDs and rejects everything else', () {
      expect(isUuid(_uuidA), isTrue);
      expect(isUuid('ADM-042'), isFalse);
      expect(isUuid('stu-1'), isFalse);
      expect(isUuid(''), isFalse);
      expect(isUuid('aaaaaaaa1111411181111111111111112'), isFalse);
    });
  });

  group('StudentOption', () {
    test('fromJson requires a UUID id', () {
      expect(
        StudentOption.fromJson(_row(_uuidA, 'Ada', 'Mwangi', 'ADM-1')),
        isNotNull,
      );
      expect(
        StudentOption.fromJson(_row('stu-1', 'Ada', 'Mwangi', 'ADM-1')),
        isNull,
      );
      expect(StudentOption.fromJson({'first_name': 'NoId'}), isNull);
    });

    test('label combines name and admission number', () {
      final o = StudentOption.fromJson(_row(_uuidA, 'Ada', 'Mwangi', 'ADM-1'))!;
      expect(o.label, 'Ada Mwangi (ADM-1)');
      final noAdm = StudentOption.fromJson(_row(_uuidA, 'Ada', 'Mwangi', ''))!;
      expect(noAdm.label, 'Ada Mwangi');
    });

    test('toJson round-trips through fromJson (offline cache contract)', () {
      final o = StudentOption.fromJson(_row(_uuidA, 'Ada', 'Mwangi', 'ADM-1'))!;
      final back = StudentOption.fromJson(o.toJson())!;
      expect(back.id, _uuidA);
      expect(back.label, o.label);
    });

    test('matches is case-insensitive over name and admission number', () {
      final o = StudentOption.fromJson(_row(_uuidA, 'Ada', 'Mwangi', 'ADM-1'))!;
      expect(o.matches('ada'), isTrue);
      expect(o.matches('mwan'), isTrue);
      expect(o.matches('adm-1'), isTrue);
      expect(o.matches('otieno'), isFalse);
    });
  });

  group('StudentLookupService.parseStudentList', () {
    test('parses the {success, data} envelope and drops non-UUID rows', () {
      final options = StudentLookupService.parseStudentList({
        'success': true,
        'data': [
          _row(_uuidA, 'Ada', 'Mwangi', 'ADM-1'),
          _row('not-a-uuid', 'Bad', 'Row', 'ADM-2'),
          'garbage',
        ],
      });
      expect(options, hasLength(1));
      expect(options.single.id, _uuidA);
    });

    test('parses a bare list', () {
      expect(
        StudentLookupService.parseStudentList([_row(_uuidB, 'B', 'B', '')]),
        hasLength(1),
      );
    });

    test('rejects malformed bodies instead of claiming there are no matches',
        () {
      for (final body in <dynamic>[
        null,
        'oops',
        {'data': 'oops'},
      ]) {
        expect(
          () => StudentLookupService.parseStudentList(body),
          throwsA(
            isA<FormatException>().having(
              (error) => error.message,
              'message',
              'students response has no data list',
            ),
          ),
        );
      }
    });
  });

  group('StudentLookupService.search', () {
    StudentLookupService build({
      required bool isOnline,
      dynamic apiBody,
      Object? apiThrows,
      List<StudentOption> cached = const [],
      List<(String, List<StudentOption>)>? cacheWrites,
      List<String>? cacheQueries,
      String? tenantId = 'tenant-1',
    }) {
      return StudentLookupService.withDeps(
        searchApi: (query) async {
          if (apiThrows != null) throw apiThrows;
          return apiBody;
        },
        isOnline: () => isOnline,
        tenantId: () => tenantId,
        cacheSearch: (tenant, lowerQuery) async {
          cacheQueries?.add(lowerQuery);
          return cached.where((o) => o.matches(lowerQuery)).toList();
        },
        cacheWrite: (tenant, students) async {
          cacheWrites?.add((tenant, students));
        },
      );
    }

    test('returns [] for queries shorter than 2 chars without searching',
        () async {
      final service = build(
        isOnline: true,
        apiBody: {
          'data': [_row(_uuidA, 'Ada', 'Mwangi', 'ADM-1')],
        },
      );
      expect(await service.search('a'), isEmpty);
      expect(await service.search('  '), isEmpty);
    });

    test('online: resolves via the API and writes the cache', () async {
      final writes = <(String, List<StudentOption>)>[];
      final service = build(
        isOnline: true,
        apiBody: {
          'data': [_row(_uuidA, 'Ada', 'Mwangi', 'ADM-1')],
        },
        cacheWrites: writes,
      );

      final options = await service.search('Ada');
      expect(options.single.id, _uuidA);
      // Results were cached for offline point-of-care reuse.
      expect(writes, hasLength(1));
      expect(writes.single.$1, 'tenant-1');
      expect(writes.single.$2.single.id, _uuidA);
    });

    test('late response is discarded instead of written into a new tenant',
        () async {
      final response = Completer<dynamic>();
      final writes = <(String, List<StudentOption>)>[];
      var tenantId = 'tenant-a';
      final service = StudentLookupService.withDeps(
        searchApi: (_) => response.future,
        isOnline: () => true,
        tenantId: () => tenantId,
        cacheSearch: (_, __) async => const [],
        cacheWrite: (tenant, students) async {
          writes.add((tenant, students));
        },
      );

      final search = service.search('Ada');
      await Future<void>.delayed(Duration.zero);
      tenantId = 'tenant-b';
      response.complete({
        'data': [_row(_uuidA, 'Ada', 'Mwangi', 'ADM-1')],
      });

      expect(await search, isEmpty);
      expect(writes, isEmpty);
    });

    test('tenant switch during cache write never exposes the stale result',
        () async {
      final writeStarted = Completer<void>();
      final finishWrite = Completer<void>();
      final writes = <(String, List<StudentOption>)>[];
      var tenantId = 'tenant-a';
      final service = StudentLookupService.withDeps(
        searchApi: (_) async => {
          'data': [_row(_uuidA, 'Ada', 'Mwangi', 'ADM-1')],
        },
        isOnline: () => true,
        tenantId: () => tenantId,
        cacheSearch: (_, __) async => const [],
        cacheWrite: (tenant, students) async {
          writes.add((tenant, students));
          writeStarted.complete();
          await finishWrite.future;
        },
      );

      final search = service.search('Ada');
      await writeStarted.future;
      expect(writes, hasLength(1));
      expect(writes.single.$1, 'tenant-a');
      tenantId = 'tenant-b';
      finishWrite.complete();

      expect(await search, isEmpty);
    });

    test('offline: searches the cache instead of the API', () async {
      final queries = <String>[];
      final service = build(
        isOnline: false,
        cached: [
          StudentOption.fromJson(_row(_uuidB, 'Bob', 'Otieno', 'ADM-9'))!,
        ],
        cacheQueries: queries,
      );

      final options = await service.search('Bob');
      expect(options.single.id, _uuidB);
      expect(queries.single, 'bob');
    });

    test('cache read failure is unavailable, never an authoritative no-match',
        () async {
      final service = StudentLookupService.withDeps(
        searchApi: (_) async => const <dynamic>[],
        isOnline: () => false,
        tenantId: () => 'tenant-1',
        cacheSearch: (_, __) async => throw StateError('cache unavailable'),
        cacheWrite: (_, __) async {},
      );

      await expectLater(
        service.search('Ada'),
        throwsA(isA<StudentLookupUnavailable>()),
      );
    });

    test('a connectivity failure while online falls back to the cache',
        () async {
      final service = build(
        isOnline: true,
        apiThrows: DioException(
          requestOptions: RequestOptions(path: '/students'),
          type: DioExceptionType.connectionError,
        ),
        cached: [
          StudentOption.fromJson(_row(_uuidB, 'Bob', 'Otieno', 'ADM-9'))!,
        ],
      );
      final options = await service.search('Bob');
      expect(options.single.id, _uuidB);
    });

    test('an explicit authorization denial never falls back to stale students',
        () async {
      final request = RequestOptions(path: '/students');
      final denial = DioException(
        requestOptions: request,
        type: DioExceptionType.badResponse,
        response: Response<void>(requestOptions: request, statusCode: 403),
      );
      final service = build(
        isOnline: true,
        apiThrows: denial,
        cached: [
          StudentOption.fromJson(_row(_uuidB, 'Bob', 'Otieno', 'ADM-9'))!,
        ],
      );

      await expectLater(
        service.search('Bob'),
        throwsA(
          isA<DioException>().having(
            (error) => error.response?.statusCode,
            'statusCode',
            403,
          ),
        ),
      );
    });

    test('a cache-write failure never breaks the search result', () async {
      final service = StudentLookupService.withDeps(
        searchApi: (_) async => {
          'data': [_row(_uuidA, 'Ada', 'Mwangi', 'ADM-1')],
        },
        isOnline: () => true,
        tenantId: () => 'tenant-1',
        cacheSearch: (_, __) async => const [],
        cacheWrite: (_, __) async => throw StateError('db closed'),
      );
      expect((await service.search('Ada')).single.id, _uuidA);
    });

    test('no tenant surfaces lookup unavailability, not a false empty result',
        () async {
      final service = build(isOnline: false, tenantId: null);
      await expectLater(
        service.search('Ada'),
        throwsA(
          isA<StudentLookupUnavailable>().having(
            (error) => error.reason,
            'reason',
            'no tenant scope for the lookup',
          ),
        ),
      );
    });
  });
}
