import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/database/app_database.dart'
    hide FileUploadCheckpoint;
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/features/files/data/drift_file_upload_checkpoint_store.dart';
import 'package:brightpath/features/files/data/file_reservation_dio_transport.dart';
import 'package:brightpath/features/files/data/file_upload_capability.dart';
import 'package:brightpath/features/files/data/file_upload_checkpoint.dart';
import 'package:brightpath/features/files/data/file_upload_client.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

/// What US-26.6 can still not prove from `apps/flutter/lib`: every obligation
/// the native device owns is driven below, but a NestJS proxy stream has no
/// client-side reader here and [DirectFileByteTransfer] issues exactly one PUT
/// per capability, so "the proxy stops at its next declared request, range or
/// chunk boundary" and the per-chunk revocation re-check stay server-owned.
const _rowGap =
    'BP-FILE-TRANSFER-001 US-26.6 NOT_PROVEN '
    '(proxy next-boundary cut-off and the per-chunk revocation re-check are '
    'server-owned: no native proxy reader exists and the native client sends '
    'one exact PUT per capability)';

const _ref = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

final _now = DateTime.utc(2030);

const _principalA = FileUploadPrincipal(tenantId: 't-1', principalId: 'u-1');
const _principalB = FileUploadPrincipal(tenantId: 't-2', principalId: 'u-2');

final _payload = FileUploadPayload(
  bytes: Uint8List.fromList([1, 2, 3]),
  contentType: 'application/pdf',
);

/// The authenticated NestJS file lifecycle, with only the HTTP adapter faked.
class _ReservationApi {
  _ReservationApi() {
    dio.interceptors.add(InterceptorsWrapper(onRequest: _handle));
  }

  final Dio dio = Dio(BaseOptions(baseUrl: 'https://api.test'));
  final List<RequestOptions> calls = [];

  /// Decides the answer to each reservation call; throw [DioException] to
  /// answer with an HTTP refusal.
  late Future<Response<Object?>> Function(RequestOptions request) answer;

  Future<void> _handle(
    RequestOptions request,
    RequestInterceptorHandler handler,
  ) async {
    calls.add(request);
    try {
      handler.resolve(await answer(request));
    } on DioException catch (error) {
      handler.reject(error);
    }
  }
}

/// The object store that the one-purpose capability points at.
class _ObjectStore {
  _ObjectStore() {
    dio.interceptors.add(InterceptorsWrapper(onRequest: _handle));
  }

  final Dio dio = Dio();
  final List<RequestOptions> puts = [];
  final List<List<int>> bodies = [];

  late Future<Response<void>> Function(RequestOptions request) answer;

  Future<void> _handle(
    RequestOptions request,
    RequestInterceptorHandler handler,
  ) async {
    puts.add(request);
    final data = request.data;
    bodies.add(
      data is Stream<List<int>>
          ? await data.expand((chunk) => chunk).toList()
          : const <int>[],
    );
    try {
      handler.resolve(await answer(request));
    } on DioException catch (error) {
      handler.reject(error);
    }
  }
}

AppDatabase _memoryDb() {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  return db;
}

FileUploadClient _client(
  _ReservationApi api,
  _ObjectStore store,
  AppDatabase db, {
  FileUploadPrincipal principal = _principalA,
}) => FileUploadClient(
  transport: FileReservationDioTransport(api.dio),
  transfer: DirectFileByteTransfer(dio: store.dio),
  checkpoints: DriftFileUploadCheckpointStore(db),
  principal: principal,
  clock: () => _now,
);

Future<List<Map<String, dynamic>>> _rows(AppDatabase db) async =>
    (await db.customSelect('SELECT * FROM file_upload_checkpoints').get())
        .map((row) => row.data)
        .toList();

/// No column can hold an authority-bearing location, whatever the server said.
void _expectNoAuthorityPersisted(List<Map<String, dynamic>> rows) {
  for (final row in rows) {
    expect(row.keys.toSet(), {
      'reservation_ref',
      'acknowledged_offset',
      'tenant_id',
      'principal_id',
      'updated_at',
    });
    expect(row.toString(), isNot(contains('https://')));
    expect(row.toString(), isNot(contains('token=')));
  }
}

Response<Object?> _grant(
  RequestOptions request, {
  required String url,
  int offset = 0,
  DateTime? expiresAt,
}) => Response<Object?>(
  requestOptions: request,
  data: {
    'reservation_ref': _ref,
    'offset': offset,
    'capability': {
      'url': url,
      'expires_at': (expiresAt ?? _now.add(const Duration(minutes: 1)))
          .toIso8601String(),
    },
  },
);

Response<Object?> _quarantined(
  RequestOptions request, {
  String fileId = 'file-1',
}) => Response<Object?>(
  requestOptions: request,
  data: {'state': 'QUARANTINED', 'file_id': fileId},
);

DioException _refusal(RequestOptions request, int status, String code) =>
    DioException(
      requestOptions: request,
      type: DioExceptionType.badResponse,
      response: Response<Object?>(
        requestOptions: request,
        statusCode: status,
        data: {'code': code},
      ),
    );

Response<void> _ok(RequestOptions request) =>
    Response<void>(requestOptions: request, statusCode: 200);

void main() {
  test(
    'BP-NATIVE-PROVIDER-CUSTODY-001 FR-023 NOT_PROVEN '
    '(platform storage inspection requires a physical device): '
    'unapproved release profiles cannot activate custody',
    () {
      expect(approvedNativeCustodyProfiles, isEmpty);
      for (final profile in ['', 'refresh-only', 'FIRST_SCHOOL_PORTAL_V1']) {
        for (final debug in [false, true]) {
          final activation = NativeCustodyActivation.evaluate(
            profileValue: profile,
            debugBuild: debug,
          );
          expect(activation.enabled, isFalse);
          expect(activation.releaseEligible, isFalse);
        }
        final release = NativeCustodyActivation.evaluate(
          profileValue: profile,
          debugBuild: false,
          unprovedDevelopmentOptIn: true,
        );
        expect(release.enabled, isFalse);
        expect(release.releaseEligible, isFalse);
      }
    },
  );

  test(
    'BP-NATIVE-PROVIDER-CUSTODY-001 US-26.1 NOT_PROVEN '
    '(login refresh restart and background storage inspection requires a '
    'physical device): disabled authority releases no credential',
    () async {
      // No platform mock: the disabled guard must return before consulting
      // either the platform adapter or the provider SDK.
      final authority = NativeSessionAuthority(
        const FlutterSecureStorage(),
        activation: NativeCustodyActivation.disabled,
        authClient: () => throw StateError('Provider must not be consulted'),
      );
      expect(authority.activationEnabled, isFalse);
      expect(await authority.accessTokenForTransport(), isNull);
      await expectLater(
        authority.refresh(),
        throwsA(isA<SessionRefreshUnavailable>()),
      );
      expect(await authority.accessTokenForTransport(), isNull);
      expect(
        authority.toString(),
        'NativeSessionAuthority(disabledPendingAdr)',
      );
    },
  );

  test(
    '$_rowGap: a revoked or narrowed authority is refused before issue and '
    'persists no checkpoint',
    () async {
      for (final code in ['FILE.AUTHORITY.REVOKED', 'FILE.SCOPE.NARROWED']) {
        final db = _memoryDb();
        final api = _ReservationApi();
        final store = _ObjectStore();
        addTearDown(api.dio.close);
        addTearDown(store.dio.close);
        api.answer = (request) async {
          throw _refusal(request, 403, code);
        };
        store.answer = (request) async => _ok(request);

        final outcome = await _client(api, store, db).upload(
          purpose: 'document',
          scopeRef: 'school-1',
          intentId: 'intent-1',
          payload: _payload,
        );

        expect(outcome, isA<FileUploadDenied>());
        expect((outcome as FileUploadDenied).code, code);
        expect(api.calls.single.path, '/files/reservations');
        // The client can only name a scope for the server to authorize: there
        // is no path, bucket or capability field it could choose.
        expect(api.calls.single.data, {
          'purpose': 'document',
          'scope_ref': 'school-1',
          'expected_bytes': _payload.bytes.length,
          'content_type': 'application/pdf',
          'checksum': _payload.checksum,
          'intent_id': 'intent-1',
        });
        expect(store.puts, isEmpty);
        expect(await _rows(db), isEmpty);
      }
    },
  );

  test(
    '$_rowGap: a revocation or narrowing before reacquire is denied, transfers '
    'nothing and deletes the checkpoint',
    () async {
      for (final code in ['FILE.AUTHORITY.REVOKED', 'FILE.SCOPE.NARROWED']) {
        final db = _memoryDb();
        final api = _ReservationApi();
        final store = _ObjectStore();
        addTearDown(api.dio.close);
        addTearDown(store.dio.close);
        await DriftFileUploadCheckpointStore(db).save(
          const FileUploadCheckpoint(
            reservationRef: _ref,
            acknowledgedOffset: 0,
            tenantId: 't-1',
            principalId: 'u-1',
          ),
        );
        api.answer = (request) async {
          throw _refusal(request, 403, code);
        };
        store.answer = (request) async => _ok(request);

        final outcome = await _client(api, store, db).resume(_ref, _payload);

        expect(outcome, isA<FileUploadDenied>());
        expect((outcome as FileUploadDenied).code, code);
        expect(api.calls.single.path, '/files/reservations/$_ref/reacquire');
        expect(api.calls.single.data, {'offset': 0});
        expect(store.puts, isEmpty);
        expect(
          api.calls.where((call) => call.path.endsWith('/confirm')),
          isEmpty,
        );
        // A refused reacquire is terminal for the reference: nothing stays
        // behind that a later attempt could retry under old authority.
        expect(await _rows(db), isEmpty);
      }
    },
  );

  test(
    '$_rowGap: an expired capability is never replayed and the restart '
    'reacquires a fresh one at the acknowledged offset',
    () async {
      final db = _memoryDb();
      final api = _ReservationApi();
      final store = _ObjectStore();
      addTearDown(api.dio.close);
      addTearDown(store.dio.close);
      const expiredUrl = 'https://storage.test/object-1?token=expired';
      const freshUrl = 'https://storage.test/object-1?token=fresh';
      var reacquires = 0;
      api.answer = (request) async {
        if (request.path.endsWith('/reacquire')) {
          reacquires++;
          return _grant(request, url: freshUrl);
        }
        if (request.path.endsWith('/confirm')) return _quarantined(request);
        return _grant(
          request,
          url: expiredUrl,
          expiresAt: _now.subtract(const Duration(seconds: 1)),
        );
      };
      store.answer = (request) async => _ok(request);
      final client = _client(api, store, db);

      final denied = await client.upload(
        purpose: 'document',
        scopeRef: 'school-1',
        intentId: 'intent-1',
        payload: _payload,
      );

      expect(denied, isA<FileUploadDenied>());
      expect((denied as FileUploadDenied).code, 'FILE.CAPABILITY.EXPIRED');
      // The expired bearer is never presented to storage...
      expect(store.puts, isEmpty);
      expect(reacquires, 0);
      // ...and nothing implies confirmation: the reference and the offset stay.
      final kept = await DriftFileUploadCheckpointStore(db).load(_ref);
      expect(kept!.acknowledgedOffset, 0);
      _expectNoAuthorityPersisted(await _rows(db));

      final resumed = await client.resume(_ref, _payload);
      expect(resumed, isA<FileUploadQuarantined>());
      expect(reacquires, 1);
      expect(api.calls[1].data, {'offset': 0});
      expect(store.puts.single.uri.toString(), freshUrl);
      expect(store.puts.map((put) => put.uri.toString()), isNot(contains(expiredUrl)));
      expect(await _rows(db), isEmpty);
    },
  );

  test(
    '$_rowGap: a caller or scope swap never reacquires and purges the foreign '
    'checkpoint',
    () async {
      final db = _memoryDb();
      final api = _ReservationApi();
      final store = _ObjectStore();
      addTearDown(api.dio.close);
      addTearDown(store.dio.close);
      await DriftFileUploadCheckpointStore(db).save(
        const FileUploadCheckpoint(
          reservationRef: _ref,
          acknowledgedOffset: 0,
          tenantId: 't-1',
          principalId: 'u-1',
        ),
      );
      api.answer = (request) async =>
          _grant(request, url: 'https://storage.test/other?token=x');
      store.answer = (request) async => _ok(request);

      final outcome = await _client(
        api,
        store,
        db,
        principal: _principalB,
      ).resume(_ref, _payload);

      expect(outcome, isA<FileUploadDenied>());
      expect((outcome as FileUploadDenied).code, 'FILE.PRINCIPAL.CHANGED');
      // Authority is never re-derived from a checkpoint: no reacquire at all.
      expect(api.calls, isEmpty);
      expect(store.puts, isEmpty);
      expect(await _rows(db), isEmpty);
    },
  );

  test(
    '$_rowGap: each reservation transfers only to its own exact one-purpose '
    'object and confirms the local bytes',
    () async {
      final db = _memoryDb();
      final api = _ReservationApi();
      final store = _ObjectStore();
      addTearDown(api.dio.close);
      addTearDown(store.dio.close);
      const urls = [
        'https://storage.test/school-1-object?token=a',
        'https://storage.test/school-2-object?token=b',
      ];
      var issued = 0;
      api.answer = (request) async {
        if (request.path.endsWith('/confirm')) return _quarantined(request);
        return _grant(request, url: urls[issued++]);
      };
      store.answer = (request) async => _ok(request);
      final client = _client(api, store, db);

      for (final scope in ['school-1', 'school-2']) {
        expect(
          await client.upload(
            purpose: 'document',
            scopeRef: scope,
            intentId: 'intent-$scope',
            payload: _payload,
          ),
          isA<FileUploadQuarantined>(),
        );
      }

      // Each reservation gets its own object; an earlier capability is never
      // reused for a later scope.
      expect(urls, hasLength(2));
      expect(urls.first, isNot(urls.last));
      expect(store.puts.map((put) => put.uri.toString()).toList(), urls);
      expect(store.bodies, [
        [1, 2, 3],
        [1, 2, 3],
      ]);
      for (final put in store.puts) {
        final headers = {
          for (final entry in put.headers.entries)
            entry.key.toLowerCase(): entry.value,
        };
        expect(put.method, 'PUT');
        expect(headers['content-length'], _payload.bytes.length);
        expect(headers['content-type'], 'application/pdf');
        expect(headers.containsKey('authorization'), isFalse);
      }
      final reserves = api.calls
          .where((call) => call.path == '/files/reservations')
          .toList();
      expect(reserves[0].data, containsPair('scope_ref', 'school-1'));
      expect(reserves[1].data, containsPair('scope_ref', 'school-2'));
      final confirms = api.calls
          .where((call) => call.path.endsWith('/confirm'))
          .toList();
      for (final confirm in confirms) {
        expect(confirm.data, {
          'bytes': _payload.bytes.length,
          'checksum': _payload.checksum,
        });
      }
      expect(await _rows(db), isEmpty);
    },
  );

  test(
    '$_rowGap: a server range beyond the local bytes transfers nothing and a '
    'range refusal implies no confirmation',
    () async {
      final db = _memoryDb();
      final api = _ReservationApi();
      final store = _ObjectStore();
      addTearDown(api.dio.close);
      addTearDown(store.dio.close);
      api.answer = (request) async {
        if (request.path.endsWith('/confirm')) {
          throw _refusal(request, 409, 'FILE.RANGE.MISMATCH');
        }
        return _grant(
          request,
          url: 'https://storage.test/object-1?token=a',
          offset: _payload.bytes.length + 5,
        );
      };
      store.answer = (request) async => _ok(request);

      final outcome = await _client(api, store, db).upload(
        purpose: 'document',
        scopeRef: 'school-1',
        intentId: 'intent-1',
        payload: _payload,
      );

      expect(outcome, isA<FileUploadDenied>());
      expect((outcome as FileUploadDenied).code, 'FILE.RANGE.MISMATCH');
      // An acknowledged range wider than the bytes this client holds cannot
      // widen access: no byte transfer and no claim beyond the local payload.
      expect(store.puts, isEmpty);
      final confirm = api.calls.singleWhere(
        (call) => call.path.endsWith('/confirm'),
      );
      expect(confirm.data, {
        'bytes': _payload.bytes.length,
        'checksum': _payload.checksum,
      });
      expect(await _rows(db), isEmpty);
    },
  );

  test(
    '$_rowGap: a refused confirmation (byte mismatch) never becomes usable and '
    'drops the reference',
    () async {
      final db = _memoryDb();
      final api = _ReservationApi();
      final store = _ObjectStore();
      addTearDown(api.dio.close);
      addTearDown(store.dio.close);
      api.answer = (request) async {
        if (request.path.endsWith('/confirm')) {
          throw _refusal(request, 409, 'FILE.CHECKSUM.MISMATCH');
        }
        return _grant(request, url: 'https://storage.test/object-1?token=a');
      };
      store.answer = (request) async => _ok(request);

      final outcome = await _client(api, store, db).upload(
        purpose: 'document',
        scopeRef: 'school-1',
        intentId: 'intent-1',
        payload: _payload,
      );

      expect(outcome, isA<FileUploadDenied>());
      expect((outcome as FileUploadDenied).code, 'FILE.CHECKSUM.MISMATCH');
      expect(store.puts, hasLength(1));
      expect(store.bodies.single, [1, 2, 3]);
      // A refused confirmation is terminal for this reservation: the ref is
      // dropped instead of being resumable into a scan or attach shortcut.
      expect(await _rows(db), isEmpty);
    },
  );

  test(
    '$_rowGap: a lost provider response keeps the checkpoint and the restart '
    'reacquires at the acknowledged offset without resending bytes',
    () async {
      final db = _memoryDb();
      final api = _ReservationApi();
      final store = _ObjectStore();
      addTearDown(api.dio.close);
      addTearDown(store.dio.close);
      const first = 'https://storage.test/object-1?token=a';
      const second = 'https://storage.test/object-1?token=b';
      api.answer = (request) async {
        if (request.path.endsWith('/confirm')) {
          throw _refusal(request, 404, 'FILE.NOT_FOUND');
        }
        return _grant(request, url: first);
      };
      store.answer = (request) async => _ok(request);
      final client = _client(api, store, db);

      final lost = await client.upload(
        purpose: 'document',
        scopeRef: 'school-1',
        intentId: 'intent-1',
        payload: _payload,
      );

      expect(lost, isA<FileUploadDenied>());
      expect((lost as FileUploadDenied).code, 'FILE.NOT_FOUND');
      // Provider loss implies no confirmation, and the acknowledged offset is
      // the only thing kept.
      final kept = await DriftFileUploadCheckpointStore(db).load(_ref);
      expect(kept!.acknowledgedOffset, _payload.bytes.length);
      _expectNoAuthorityPersisted(await _rows(db));

      api.answer = (request) async {
        if (request.path.endsWith('/confirm')) return _quarantined(request);
        return _grant(request, url: second, offset: _payload.bytes.length);
      };
      final resumed = await client.resume(_ref, _payload);

      expect(resumed, isA<FileUploadQuarantined>());
      final reacquire = api.calls.singleWhere(
        (call) => call.path.endsWith('/reacquire'),
      );
      expect(reacquire.data, {'offset': _payload.bytes.length});
      // Every byte is already acknowledged: no second PUT, and the fresh
      // capability was not needed for a transfer.
      expect(store.puts, hasLength(1));
      expect(store.puts.map((put) => put.uri.toString()), isNot(contains(second)));
      expect(await _rows(db), isEmpty);
    },
  );

  test(
    '$_rowGap: a restart resumes from the persisted acknowledged offset with '
    'nothing authority-bearing on disk',
    () async {
      final dir = Directory.systemTemp.createTempSync('bp26_us266_');
      addTearDown(() => dir.deleteSync(recursive: true));
      final file = File('${dir.path}/files.sqlite');
      var db = AppDatabase(NativeDatabase(file));
      addTearDown(() async {
        await db.close();
      });

      final before = _ReservationApi();
      final beforeStore = _ObjectStore();
      addTearDown(before.dio.close);
      addTearDown(beforeStore.dio.close);
      before.answer = (request) async =>
          _grant(request, url: 'https://storage.test/object-1?token=a');
      beforeStore.answer = (request) async {
        throw DioException(
          requestOptions: request,
          type: DioExceptionType.connectionError,
        );
      };

      await expectLater(
        _client(
          before,
          beforeStore,
          db,
        ).upload(
          purpose: 'document',
          scopeRef: 'school-1',
          intentId: 'intent-1',
          payload: _payload,
        ),
        throwsA(isA<FileTransferFailed>()),
      );
      // An interrupted transfer is never confirmed on the strength of the
      // bytes it may have delivered.
      expect(
        before.calls.where((call) => call.path.endsWith('/confirm')),
        isEmpty,
      );
      final persisted = await _rows(db);
      expect(persisted, hasLength(1));
      expect(persisted.single['acknowledged_offset'], 0);
      expect(
        (await DriftFileUploadCheckpointStore(db).load(_ref))!.belongsTo(
          _principalA,
        ),
        isTrue,
      );
      _expectNoAuthorityPersisted(persisted);

      // Process death: the same bytes on disk, a fresh connection and fresh
      // transports. Resume knows only the opaque reference.
      await db.close();
      db = AppDatabase(NativeDatabase(file));
      final after = _ReservationApi();
      final afterStore = _ObjectStore();
      addTearDown(after.dio.close);
      addTearDown(afterStore.dio.close);
      after.answer = (request) async {
        if (request.path.endsWith('/confirm')) return _quarantined(request);
        return _grant(request, url: 'https://storage.test/object-2?token=b');
      };
      afterStore.answer = (request) async => _ok(request);

      final resumed = await _client(
        after,
        afterStore,
        db,
      ).resume(_ref, _payload);

      expect(resumed, isA<FileUploadQuarantined>());
      expect(after.calls.first.path, '/files/reservations/$_ref/reacquire');
      expect(after.calls.first.data, {'offset': 0});
      expect(
        afterStore.puts.single.uri.toString(),
        'https://storage.test/object-2?token=b',
      );
      expect((resumed as FileUploadQuarantined).fileId, 'file-1');
      expect(await _rows(db), isEmpty);
    },
  );

  test(
    'BP-LEGAL-001 US-26.7 NOT_PROVEN '
    '(jurisdiction-specific evidence admission is server-owned): '
    'the portal-only profile admits no native effects',
    () {
      const boundary = NativeOfflineBoundary.firstSchoolPortalV1;
      expect(boundary.profileId, 'FIRST_SCHOOL_PORTAL_V1');
      expect(boundary.operations, isEmpty);
      expect(boundary.offlineOperationIds(), isEmpty);
      expect(boundary.mayQueue(paymentSettlementOperationId), isFalse);
      for (final online in [false, true]) {
        expect(
          boundary.stateOf(paymentSettlementOperationId, online: online),
          NativeOperationState.absent,
        );
        expect(
          boundary.entryStatus(paymentSettlementOperationId, online: online),
          isNull,
        );
      }
    },
  );
}
