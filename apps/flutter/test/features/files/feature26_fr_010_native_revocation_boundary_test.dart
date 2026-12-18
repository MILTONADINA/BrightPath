// Feature 26 FR-010 (BP-FILE-REVOCATION-BOUNDARY-001) — the native device
// half of the row.
//
// The row splits into a device obligation and a server obligation. The server
// obligation is the NestJS proxy that revalidates principal, relationship,
// scope, purpose, object and profile generation at every profile-bounded
// request/range/chunk boundary. That surface is not exercised here. What this
// file proves is the device obligation, on the SHIPPED paths:
//
//   * a direct bearer capability is bounded by its expiry: the cached
//     capability of a queued upload is used only while it is still valid and
//     is dropped once it expires, so no byte is offered on an expired bearer;
//   * a stored upload URL is never replayed: a queue record that still carries
//     a signed capability/object key (written before the custody fix) is
//     scrubbed and the stale URL is never presented to storage;
//   * revocation re-requests through NestJS: a revoked/expired bearer rejected
//     by storage (400/401/403) causes a fresh reservation through the NestJS
//     endpoints, and a denied renewal transfers nothing and confirms nothing.
//
// Real code under test: lib/core/services/file_upload_service.dart over the
// production durable queue (sync_queue_drift_store -> the allowlisted Drift
// operation-record table) on a real in-memory SQLite database, the shipped
// FileUploadProtocol/FileUploadHttp three-step upload, and the real byte
// transfer: a loopback HttpServer stands in for the one-purpose Storage
// capability and receives actual bytes over a socket. Only the NestJS answers
// (POST /files/upload-url, POST /files/confirm, GET /files/:id) are faked.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart'
    hide FileUploadCheckpoint, SyncOperation;
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/services/file_upload_service.dart';
import 'package:dio/dio.dart';
import 'package:drift/drift.dart' show Variable;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/offline/sync_service_test_helpers.dart'
    show InMemorySyncQueueLock;
import '../../helpers/fake_secure_storage.dart';

const _row = 'Feature 26 FR-010 (BP-FILE-REVOCATION-BOUNDARY-001)';

/// The one-purpose Storage boundary: real sockets, real bytes, but a local
/// object store. Each token has its own answer plan so a test can express
/// "this bearer was revoked" (403) or "this transfer was interrupted" (500).
class _ObjectStore {
  _ObjectStore._(this._server);

  static Future<_ObjectStore> start({
    Map<String, List<int>> plan = const {},
    Future<void> Function(String token)? onRequest,
  }) async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    final store = _ObjectStore._(server);
    store._plan = plan;
    store._onRequest = onRequest;
    server.listen(store._handle);
    addTearDown(() => server.close(force: true));
    return store;
  }

  final HttpServer _server;
  Map<String, List<int>> _plan = const {};
  Future<void> Function(String token)? _onRequest;

  /// Every token presented in order, so a test can show which bearer was used.
  final tokens = <String>[];
  final bodies = <List<int>>[];
  int acknowledged = 0;

  String capability(String token) =>
      'http://${_server.address.address}:${_server.port}/upload?token=$token';

  Future<void> _handle(HttpRequest request) async {
    final token = request.uri.queryParameters['token'] ?? '';
    final body = <int>[];
    await for (final chunk in request) {
      body.addAll(chunk);
    }
    tokens.add(token);
    bodies.add(body);
    await _onRequest?.call(token);
    final plan = _plan[token] ?? const [200];
    final attempt = tokens.where((t) => t == token).length - 1;
    final status = plan[attempt < plan.length ? attempt : plan.length - 1];
    request.response.statusCode = status;
    await request.response.close();
    if (status == 200) acknowledged++;
  }
}

/// The authenticated NestJS boundary. Reservation answers are scripted per
/// attempt: the token of the capability, its `expiresIn`, or a typed refusal.
class _NestApi extends ApiClient {
  _NestApi(this.store) : super(storage: FakeSecureStorage());

  final _ObjectStore store;

  /// One entry per reservation attempt, in order.
  final reservations = <_Reservation>[];
  final calls = <String>[];
  int confirmations = 0;
  int reads = 0;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls.add('POST $path');
    if (path == '/files/upload-url') {
      final index = calls.where((c) => c == 'POST /files/upload-url').length - 1;
      final answer = reservations[index];
      if (answer.denial != null) {
        throw DioException.badResponse(
          statusCode: 403,
          requestOptions: RequestOptions(path: path),
          response: Response<Object?>(
            requestOptions: RequestOptions(path: path),
            statusCode: 403,
            data: {
              'error': {'code': answer.denial},
            },
          ),
        );
      }
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: <String, dynamic>{
          'uploadUrl': store.capability(answer.token),
          'path': 'tenant/uploads/report.pdf',
          'expiresIn': answer.expiresIn,
        } as T,
      );
    }
    if (path == '/files/confirm') {
      confirmations++;
      // The backend's exact "these bytes do not exist" answer until the
      // provider has acknowledged the reservation's bytes.
      if (store.acknowledged == 0) {
        throw DioException.badResponse(
          statusCode: 404,
          requestOptions: RequestOptions(path: path),
          response: Response<Object?>(
            requestOptions: RequestOptions(path: path),
            statusCode: 404,
            data: {
              'error': {'code': 'FILE.NOT_FOUND'},
            },
          ),
        );
      }
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 201,
        data: <String, dynamic>{'id': 'file-1'} as T,
      );
    }
    throw StateError('unexpected POST $path');
  }

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    calls.add('GET $path');
    reads++;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <String, dynamic>{
        'signedUrl': 'https://files.test/signed?sig=fresh',
      } as T,
    );
  }
}

class _Reservation {
  const _Reservation(this.token, {this.expiresIn = 600, this.denial});

  final String token;
  final int expiresIn;
  final String? denial;
}

AppDatabase _memoryDb() {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  return db;
}

Future<SyncQueueManager> _queue(AppDatabase db) async {
  final queue = SyncQueueManager(
    persistence: SyncQueueDriftStore(
      database: db,
      legacyStorage: FakeSecureStorage(),
    ),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();
  return queue;
}

/// The one durable row of a queued upload, and its JSON payload fields.
Future<Map<String, Object?>> _payloadFields(AppDatabase db) async {
  final rows = await db
      .customSelect(
        'SELECT * FROM offline_operation_records '
        'WHERE catalogue_operation_id = ?',
        variables: [
          const Variable<String>(NativeCatalogueOperation.fileUploadTransfer),
        ],
      )
      .get();
  expect(rows, hasLength(1));
  final encoded = rows.single.data['payload_fields'] as String;
  return Map<String, Object?>.from(
    (jsonDecode(encoded) as Map).cast<String, Object?>(),
  );
}

/// A queue record written before the custody fix: it still carries a signed
/// capability, its expiry and the server-selected object key.
SyncOperation _staleRecord(_ObjectStore store, String filePath) => SyncOperation(
  id: 'upload-1',
  type: SyncOperationType.create,
  table: 'file_uploads',
  entityId: 'upload-1',
  tenantId: 'tenant-1',
  userId: 'user-1',
  organizationId: 'org-1',
  data: {
    'filePath': filePath,
    'uploadedPath': 'tenant/uploads/report.pdf',
    'uploadCategory': 'document',
    'uploadFileName': 'report.pdf',
    'uploadMimeType': 'application/pdf',
    'uploadSizeBytes': 3,
    'uploadUrl': store.capability('stale'),
    'uploadUrlExpiresAt': 1,
    'uploadPutAcknowledged': false,
  },
);

FileUploadService _service(
  ApiClient api,
  SyncQueueManager queue,
  Directory sandbox,
) => FileUploadService(
  apiClient: api,
  isOnline: () => true,
  syncQueue: queue,
  currentTenantId: () => 'tenant-1',
  currentUserId: () => 'user-1',
  outbox: FileUploadOutbox(
    directory: () async => Directory('${sandbox.path}/upload_outbox'),
  ),
);

Directory _sandbox() {
  final dir = Directory.systemTemp.createTempSync('bp26_fr010_');
  addTearDown(() => dir.deleteSync(recursive: true));
  return dir;
}

void main() {
  test(
    '$_row NOT_PROVEN (the NestJS proxy per-boundary revalidation is '
    'server-owned and not exercised here): '
    'a revoked direct capability is never replayed — the device '
    'scrubs the stored upload URL and re-requests a fresh capability through '
    'NestJS before this attempt may move a byte',
    () async {
      final sandbox = _sandbox();
      final db = _memoryDb();
      late Map<String, Object?> atRevokedPut;
      final store = await _ObjectStore.start(
        plan: const {
          'revoked': [403],
          'fresh': [200],
        },
        onRequest: (token) async {
          if (token == 'revoked') atRevokedPut = await _payloadFields(db);
        },
      );
      final api = _NestApi(store)
        ..reservations.addAll(const [
          _Reservation('revoked'),
          _Reservation('fresh'),
        ]);
      final queue = await _queue(db);
      final staged = await FileUploadOutbox(
        directory: () async => Directory('${sandbox.path}/upload_outbox'),
      ).stage(
        File('${sandbox.path}/report.pdf')..writeAsBytesSync(const [1, 2, 3]),
      );
      await queue.enqueue(_staleRecord(store, staged.path));

      await _service(api, queue, sandbox).replayQueued(queue.pending.single);

      // The stale URL in the durable record is never presented; the revoked
      // bearer is rejected once, then the device asks NestJS again and moves
      // the bytes only to the freshly issued one.
      expect(store.tokens, ['revoked', 'fresh']);
      expect(store.bodies.last, const [1, 2, 3]);
      expect(
        api.calls.where((c) => c == 'POST /files/upload-url'),
        hasLength(2),
        reason: 'exactly one renewal after the revocation',
      );
      expect(api.confirmations, 1);
      expect(api.reads, 1);

      // Not even transiently does the durable row hold a capability: the
      // record is scrubbed before the bytes are offered to storage.
      expect(atRevokedPut['uploadUrl'], isNull);
      expect(atRevokedPut['uploadUrlExpiresAt'], isNull);
      expect(atRevokedPut['uploadedPath'], isNull);

      // Nor is the fresh capability or the signed download URL written back.
      final finalFields = await _payloadFields(db);
      expect(finalFields['confirmedFileId'], 'file-1');
      expect(finalFields['uploadUrl'], isNull);
      expect(finalFields['uploadUrlExpiresAt'], isNull);
      expect(finalFields['uploadedPath'], isNull);
      expect(finalFields.toString(), isNot(contains('http')));
      expect(finalFields.toString(), isNot(contains('stale')));
      expect(finalFields.toString(), isNot(contains('signed')));
    },
  );

  test(
    '$_row NOT_PROVEN (the NestJS proxy per-boundary revalidation is '
    'server-owned and not exercised here): '
    'a denied renewal transfers nothing, confirms nothing and leaves '
    'no capability or confirmation in the durable record',
    () async {
      final sandbox = _sandbox();
      final store = await _ObjectStore.start(
        plan: const {
          'revoked': [403],
        },
      );
      final db = _memoryDb();
      final api = _NestApi(store)
        ..reservations.addAll(const [
          _Reservation('revoked'),
          _Reservation('', denial: 'FILE.AUTHORITY.REVOKED'),
        ]);
      final queue = await _queue(db);
      final staged = await FileUploadOutbox(
        directory: () async => Directory('${sandbox.path}/upload_outbox'),
      ).stage(
        File('${sandbox.path}/report.pdf')..writeAsBytesSync(const [4, 5, 6]),
      );
      await queue.enqueue(_staleRecord(store, staged.path));

      await expectLater(
        _service(api, queue, sandbox).replayQueued(queue.pending.single),
        throwsA(isA<DioException>()),
      );

      // The revocation was discovered at the transfer boundary; the retry was
      // refused by NestJS, so no confirm and no second byte.
      expect(store.tokens, ['revoked']);
      expect(
        api.calls.where((c) => c == 'POST /files/upload-url'),
        hasLength(2),
      );
      expect(api.confirmations, 0);
      final fields = await _payloadFields(db);
      expect(fields['confirmedFileId'], isNull);
      expect(fields['uploadUrl'], isNull);
      expect(fields['uploadedPath'], isNull);
    },
  );

  test(
    '$_row NOT_PROVEN (the NestJS proxy per-boundary revalidation is '
    'server-owned and not exercised here): '
    'an expired cached capability is dropped and the retry reacquires '
    'from NestJS, so no byte is offered on a bearer past its expiry',
    () async {
      final sandbox = _sandbox();
      // The expired bearer answers 200 if it is ever presented again: only the
      // device dropping it keeps the retry off it.
      final store = await _ObjectStore.start(
        plan: const {
          'expired': [500, 200],
          'fresh': [200],
        },
      );
      final db = _memoryDb();
      final api = _NestApi(store)
        ..reservations.addAll(const [
          _Reservation('expired', expiresIn: 3),
          _Reservation('fresh'),
        ]);
      final queue = await _queue(db);
      final service = _service(api, queue, sandbox);
      final file = File('${sandbox.path}/report.pdf')
        ..writeAsBytesSync(const [7, 8, 9]);

      // First attempt: the provider fails the transfer, so the reservation
      // (with a 3-second capability) stays cached for a retry.
      await expectLater(
        service.upload(file, context: 'document'),
        throwsA(isA<FileUploadException>()),
      );
      expect(store.tokens, ['expired']);

      await service.replayQueued(queue.pending.single);

      // The retry did NOT reuse the now-expired bearer: a second reservation
      // went to NestJS and the bytes went only to the fresh capability.
      expect(
        api.calls.where((c) => c == 'POST /files/upload-url'),
        hasLength(2),
      );
      expect(store.tokens, ['expired', 'fresh']);
      expect((await _payloadFields(db))['confirmedFileId'], 'file-1');
    },
  );

  test(
    '$_row NOT_PROVEN (the NestJS proxy per-boundary revalidation is '
    'server-owned and not exercised here): '
    'a still-valid cached capability is reused for the same '
    'reservation, so expiry — not a blanket re-reserve — is the boundary',
    () async {
      final sandbox = _sandbox();
      final store = await _ObjectStore.start(
        plan: const {
          'live': [500, 200],
        },
      );
      final db = _memoryDb();
      final api = _NestApi(store)
        ..reservations.addAll(const [_Reservation('live')]);
      final queue = await _queue(db);
      final service = _service(api, queue, sandbox);
      final file = File('${sandbox.path}/report.pdf')
        ..writeAsBytesSync(const [1, 1, 1]);

      await expectLater(
        service.upload(file, context: 'document'),
        throwsA(isA<FileUploadException>()),
      );
      await service.replayQueued(queue.pending.single);

      // The unexpired reservation was reused: one reservation, two transfer
      // attempts on the same bearer, and a confirmation only after the bytes.
      expect(
        api.calls.where((c) => c == 'POST /files/upload-url'),
        hasLength(1),
      );
      expect(store.tokens, ['live', 'live']);
      // One probe (the backend's "no bytes yet" answer) before the re-PUT on
      // the cached bearer, then the confirmation that follows the bytes.
      expect(api.confirmations, 2);
      expect((await _payloadFields(db))['confirmedFileId'], 'file-1');
    },
  );
}
