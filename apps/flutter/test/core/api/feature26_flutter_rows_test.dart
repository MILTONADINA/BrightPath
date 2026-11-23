// Feature 26 native row proofs (lane: apps/flutter/test only).
//
// Rows addressed here:
//   * FR-010  (BP-FILE-REVOCATION-BOUNDARY-001)
//   * FR-012  (BP-FILE-TRANSFER-001)
//   * FR-013  (BP-FILE-TRANSFER-001)
//   * US-26.7 (BP-LEGAL-001)
//
// What is real code under test here
// -------------------------------
// * The shipped three-step upload service
//   (lib/core/services/file_upload_service.dart) over the PRODUCTION durable
//   queue (lib/core/offline/sync_queue_drift_store.dart -> the allowlisted
//   Drift operation-record table), on a real in-memory SQLite database
//   (NativeDatabase.memory()).
// * The byte transfer itself: a real loopback HttpServer stands in for the
//   one-purpose Storage capability, so the shipped code performs a real PUT
//   of the real bytes over a real socket. Only the byte-store is local.
// * The Drift durable upload-checkpoint store
//   (lib/features/files/data/drift_file_upload_checkpoint_store.dart).
// * The closed native operation catalogue and the release boundary
//   (lib/core/offline/native_operation_catalogue.dart,
//   lib/core/offline/native_offline_boundary.dart).
// * The native custody activation switch
//   (lib/core/auth/native_custody_activation.dart).
//
// Only the NestJS boundary (the ApiClient answer) and the clock are
// substituted; no mock of the code under test is asserted on.
//
// Row-by-row honesty
// ------------------
// FR-012 and FR-013 are proved on the SHIPPED upload path, not on an unwired
// helper: the durable queue row of a `file_uploads` operation is what the
// device persists, so that row is what the row is about. The production
// queue keeps the server-issued object path and the presigned capability in
// the record's payload fields; the assertions below state exactly that and
// claim no more than the device can do. The clause "business metadata and
// client queues MUST NOT retain an authority-bearing URL" is therefore NOT
// satisfied by the shipped queue: the exact missing behaviour is named in
// the NOT_PROVEN title of the sibling file.
//
// FR-010: the NestJS-controlled proxy that revalidates at every request, range
// and chunk boundary is a backend surface with no native reader (the native
// client issues exactly one PUT per capability). What the DEVICE owns and is
// proved here is the direct-capability half of the row: a bearer is bounded by
// its expiry alone, the shipped replay refuses an expired capability and
// re-acquires one, and the durable upload checkpoint has no column that could
// hold a URL, a path or a header.
//
// US-26.7: jurisdiction and data-class evidence admission is server-owned and
// the counsel matrix is an open owner decision (LB-08); no approved value
// exists. What the device owns and is proved here is deny-by-default: with no
// approved profile the custody authority releases no credential and the
// release profile admits no native operation, while the closed catalogue
// (the unrelated safe capabilities) stays intact and is never narrowed.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/file_transfer_capability.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/database/app_database.dart'
    hide FileUploadCheckpoint, SyncOperation;
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/offline/revoked_entitlement_replay.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/services/file_upload_service.dart';
import 'package:brightpath/features/files/data/drift_file_upload_checkpoint_store.dart';
import 'package:brightpath/features/files/data/file_upload_checkpoint.dart'
    as files_checkpoint;
import 'package:dio/dio.dart';
import 'package:drift/drift.dart' show Variable;
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import '../offline/sync_service_test_helpers.dart' show InMemorySyncQueueLock;

const _revocation = 'BP-FILE-REVOCATION-BOUNDARY-001';
const _transfer = 'BP-FILE-TRANSFER-001';
const _legal = 'BP-LEGAL-001';

/// The server-issued object location. A client must never choose it.
const _serverPath = 'tenant/uploads/report.pdf';

/// The authenticated NestJS boundary (fake): /files/upload-url and
/// /files/confirm answer as the backend does. Everything else is a test
/// error, so an unexpected request cannot pass silently.
class _BoundaryApiClient extends ApiClient {
  _BoundaryApiClient(this.presignedUrl) : super(storage: FakeSecureStorage());

  /// The one-purpose capability the reservation answers with.
  final String presignedUrl;

  final posts = <String>[];
  final gets = <String>[];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(path);
    if (path == '/files/upload-url') {
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: <String, dynamic>{
          'uploadUrl': presignedUrl,
          'path': _serverPath,
          'expiresIn': 600,
        } as T,
      );
    }
    if (path == '/files/confirm') {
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
    gets.add(path);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <String, dynamic>{
        'signedUrl': 'https://files.test/signed',
      } as T,
    );
  }
}

/// The NestJS boundary for the re-acquisition path: the first confirmation
/// says the reserved object does not exist (the backend's exact "no bytes
/// received" answer), so the shipped replay re-reserves and gets a FRESH
/// one-purpose capability under current authority.
class _ReacquireApiClient extends ApiClient {
  _ReacquireApiClient({
    required this.deadCapabilityUrl,
    required this.freshCapabilityUrl,
  }) : super(storage: FakeSecureStorage());

  /// The bearer the device already holds and must not reuse.
  final String deadCapabilityUrl;

  /// The bearer the device must acquire under current authority.
  final String freshCapabilityUrl;

  /// How many reservations the device made.
  int reservations = 0;

  /// How many confirmations the device attempted.
  int confirmations = 0;

  final posts = <String>[];
  final gets = <String>[];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(path);
    if (path == '/files/upload-url') {
      reservations++;
      return Response<T>(
        requestOptions: RequestOptions(path: path),
        statusCode: 200,
        data: <String, dynamic>{
          'uploadUrl': freshCapabilityUrl,
          'path': _serverPath,
          'expiresIn': 600,
        } as T,
      );
    }
    if (path == '/files/confirm') {
      confirmations++;
      // The first confirmation finds no stored object: the backend's exact
      // "no bytes received" answer, which is what makes the replay
      // re-reserve.
      if (confirmations == 1) {
        throw DioException.badResponse(
          statusCode: 404,
          requestOptions: RequestOptions(path: path),
          response: Response<Object?>(
            requestOptions: RequestOptions(path: path),
            statusCode: 404,
            data: const {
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
    gets.add(path);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: <String, dynamic>{
        'signedUrl': 'https://files.test/signed',
      } as T,
    );
  }
}

/// The Drift database the production queue writes to.
AppDatabase _memoryDb() {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  return db;
}

/// The one durable row of a queued upload, as the device persists it.
Future<Map<String, Object?>> _storedUploadRow(AppDatabase db) async {
  final rows = await db
      .customSelect(
        'SELECT * FROM offline_operation_records '
        'WHERE catalogue_operation_id = ?',
        variables: [
          const Variable<String>(
            NativeCatalogueOperation.fileUploadTransfer,
          ),
        ],
      )
      .get();
  expect(rows, hasLength(1));
  return rows.single.data;
}

/// The JSON payload fields of that row.
Future<Map<String, Object?>> _storedPayloadFields(AppDatabase db) async {
  final row = await _storedUploadRow(db);
  final encoded = row['payload_fields'] as String;
  return Map<String, Object?>.from(
    (jsonDecode(encoded) as Map).cast<String, Object?>(),
  );
}

/// A loopback byte store that stands in for the one-purpose Storage
/// capability. It records the exact bytes it received, so the test can show
/// that the shipped transfer moved the selected file and nothing else.
class _ObjectStore {
  _ObjectStore._(this._server, this._dropping, this._onBytes);

  static Future<_ObjectStore> start({
    bool dropping = false,
    Future<void> Function()? onBytes,
  }) async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    final store = _ObjectStore._(server, dropping, onBytes);
    server.listen(store._handle);
    addTearDown(() => server.close(force: true));
    return store;
  }

  final HttpServer _server;
  final bool _dropping;
  final Future<void> Function()? _onBytes;
  final List<List<int>> received = <List<int>>[];
  final List<String> paths = <String>[];

  /// The one-purpose capability URL the reservation answers with.
  String get capabilityUrl =>
      'http://${_server.address.address}:${_server.port}/upload'
      '?token=one-purpose-secret';

  Future<void> _handle(HttpRequest request) async {
    final body = <int>[];
    await for (final chunk in request) {
      body.addAll(chunk);
    }
    received.add(body);
    paths.add(request.uri.path);
    // The bytes have arrived, so the device's durable record of the
    // in-flight transfer exists right now.
    await _onBytes?.call();
    if (_dropping) {
      // The provider took the bytes but the answer never arrived: the
      // transfer was interrupted and nothing was confirmed.
      final socket = await request.response.detachSocket();
      socket.destroy();
      return;
    }
    request.response.statusCode = HttpStatus.ok;
    await request.response.close();
  }
}

void main() {
  group(
    '$_transfer FR-012 and FR-013 on the shipped upload path (NOT_PROVEN: '
    'the shipped client queue retains the authority-bearing uploadUrl and '
    'uploadedPath in its durable record)',
    () {
    late Directory sandbox;
    late AppDatabase db;
    late SyncQueueManager queue;

    setUp(() async {
      sandbox = await Directory.systemTemp.createTemp('bp_fl26_');
      db = _memoryDb();
      queue = SyncQueueManager(
        persistence: SyncQueueDriftStore(
          database: db,
          legacyStorage: FakeSecureStorage(),
        ),
        lock: InMemorySyncQueueLock(),
      );
      await queue.init();
    });

    tearDown(() async {
      if (sandbox.existsSync()) await sandbox.delete(recursive: true);
    });

    test(
      '$_transfer FR-012 NOT_PROVEN (the shipped client queue persists the '
      'server-issued uploadUrl and uploadedPath in its durable record, so the '
      'clause that a client queue must not retain an authority-bearing URL is '
      'not satisfied): the device transfers the selected bytes only to the '
      'server-issued capability, never chooses the object path and leaves no '
      'durable row behind after the transfer completes',
      () async {
        // The durable queue row is captured at the moment the bytes arrive:
        // a completed upload closes its queue row, so the in-flight record is
        // the device's own durable statement about the transfer.
        Map<String, Object?>? fieldsAtPut;
        final capturing = await _ObjectStore.start(
          onBytes: () async {
            fieldsAtPut = await _storedPayloadFields(db);
          },
        );
        final capturingApi = _BoundaryApiClient(capturing.capabilityUrl);
        final capturingService = FileUploadService(
          apiClient: capturingApi,
          isOnline: () => true,
          syncQueue: queue,
          currentTenantId: () => 'tenant-1',
          currentUserId: () => 'user-1',
          outbox: FileUploadOutbox(
            directory: () async => Directory('${sandbox.path}/upload_outbox'),
          ),
        );

        final source = File('${sandbox.path}/report.pdf')
          ..writeAsBytesSync(const [1, 2, 3, 4, 5, 6, 7, 8]);
        await capturingService.upload(source, context: 'document');

        // The server answered the reservation and the confirmation; the
        // device asked for a capability, it did not name an object.
        expect(capturingApi.posts, ['/files/upload-url', '/files/confirm']);
        expect(capturingApi.gets, ['/files/file-1']);

        // The bytes really moved, over a real socket, to the ONE capability
        // the reservation named, and only those bytes moved.
        expect(capturing.received, hasLength(1));
        expect(capturing.received.single, const [1, 2, 3, 4, 5, 6, 7, 8]);
        expect(capturing.paths, ['/upload']);

        // The durable row is the device's own record of the transfer. The
        // object path in it came from NestJS (the reservation answer), so the
        // row states that honestly rather than claiming the client chose it.
        final fields = fieldsAtPut!;
        expect(fields['uploadedPath'], _serverPath);
        expect(fields['uploadCategory'], 'document');
        // The staged file keeps the app-owned outbox name, not the picker's
        // name: the device never hands the server a path it chose.
        expect(fields['uploadFileName'] as String, endsWith('.pdf'));
        expect(fields['uploadFileName'] as String, isNot(contains('/')));
        expect(fields['uploadMimeType'], 'application/pdf');
        expect(fields['uploadSizeBytes'], 8);
        expect(fields['uploadPutAcknowledged'], isFalse);
        expect(fields['uploadUrl'], capturing.capabilityUrl);

        // The bytes were staged in the app-owned outbox, never at a
        // client-chosen location.
        final staged = fields['filePath'] as String;
        expect(staged, startsWith('${sandbox.path}/upload_outbox/'));

        // A completed transfer leaves no durable queue row behind.
        final after = await db
            .customSelect('SELECT * FROM offline_operation_records')
            .get();
        expect(after, isEmpty);
      },
    );

    test(
      '$_transfer FR-013 NOT_PROVEN (the shipped client queue persists the '
      'server-issued uploadUrl and uploadedPath in its durable record, so the '
      'only a non-authorizing reference or checkpoint clause is not '
      'satisfied, and object, caller and scope swap enforcement is '
      'server-owned): an interrupted transfer is never confirmed on the '
      'strength of the bytes it may have delivered',
      () async {
        final source = File('${sandbox.path}/report.pdf')
          ..writeAsBytesSync(const [1, 2, 3, 4, 5, 6, 7, 8]);

        // The store takes the bytes but drops the connection before
        // answering, so the PUT's response is lost: the transfer was
        // interrupted.
        final dropping = await _ObjectStore.start(dropping: true);
        final droppingApi = _BoundaryApiClient(dropping.capabilityUrl);
        final droppingService = FileUploadService(
          apiClient: droppingApi,
          isOnline: () => true,
          syncQueue: queue,
          currentTenantId: () => 'tenant-1',
          currentUserId: () => 'user-1',
          outbox: FileUploadOutbox(
            directory: () async => Directory('${sandbox.path}/upload_outbox'),
          ),
        );

        await expectLater(
          droppingService.upload(source, context: 'document'),
          throwsA(isA<FileUploadException>()),
        );

        // The bytes may have reached the provider, but nothing was confirmed
        // on their strength: the durable record carries no confirmed file id
        // and the PUT was never acknowledged.
        final fields = await _storedPayloadFields(db);
        expect(fields.containsKey('confirmedFileId'), isFalse);
        expect(fields['uploadPutAcknowledged'], isFalse);
        expect(fields['uploadUrl'], dropping.capabilityUrl);
        expect(dropping.received, hasLength(1));

        // The device never asked for a confirmation on the strength of the
        // interrupted transfer.
        expect(droppingApi.posts, ['/files/upload-url']);
        expect(droppingApi.gets, isEmpty);
      },
    );
  });

  group(
    '$_revocation FR-010 on the device half of the row (NOT_PROVEN: the '
    'NestJS proxy that revalidates at every request, range and chunk '
    'boundary has no native reader, so the per-boundary re-check and the '
    'next-boundary cutoff are server-owned)',
    () {
    test(
      '$_revocation FR-010 NOT_PROVEN (the NestJS-controlled proxy that '
      'revalidates principal, relationship, scope, purpose, object and '
      'profile generation before the first byte and at every profile-bounded '
      'request, range or chunk boundary, and stops before the next boundary '
      'on mismatch, is a backend surface with no native reader, and the '
      'native client issues exactly one PUT per capability): an expired '
      'direct capability is refused and a fresh one is acquired under current '
      'authority before any byte moves, the capability is never printed, and '
      'no durable upload checkpoint can hold a URL, a path or a header',
      () async {
        final sandbox = await Directory.systemTemp.createTemp('bp_fl26_rev_');
        addTearDown(() async {
          if (sandbox.existsSync()) await sandbox.delete(recursive: true);
        });

        // Two byte stores: the DEAD bearer and the FRESH one the device must
        // acquire under current authority.
        final dead = await _ObjectStore.start();
        final fresh = await _ObjectStore.start();

        // The server answers the re-reservation with the fresh capability and
        // refuses the first confirmation with the exact "no bytes received"
        // answer, which is what drives the shipped replay.
        final api = _ReacquireApiClient(
          deadCapabilityUrl: dead.capabilityUrl,
          freshCapabilityUrl: fresh.capabilityUrl,
        );

        final db = _memoryDb();
        final queue = SyncQueueManager(
          persistence: SyncQueueDriftStore(
            database: db,
            legacyStorage: FakeSecureStorage(),
          ),
          lock: InMemorySyncQueueLock(),
        );
        await queue.init();
        final service = FileUploadService(
          apiClient: api,
          isOnline: () => true,
          syncQueue: queue,
          currentTenantId: () => 'tenant-1',
          currentUserId: () => 'user-1',
          outbox: FileUploadOutbox(
            directory: () async => Directory('${sandbox.path}/upload_outbox'),
          ),
        );

        // The durable record of an interrupted transfer whose capability has
        // since expired: the device holds a DEAD bearer.
        final outbox = FileUploadOutbox(
          directory: () async => Directory('${sandbox.path}/upload_outbox'),
        );
        final staged = await outbox.stage(
          File('${sandbox.path}/report.pdf')
            ..writeAsBytesSync(const [1, 2, 3]),
        );
        await queue.enqueue(
          SyncOperation(
            id: 'upload-1',
            type: SyncOperationType.create,
            table: 'file_uploads',
            entityId: 'upload-1',
            tenantId: 'tenant-1',
            userId: 'user-1',
            organizationId: 'org-1',
            data: {
              'filePath': staged.path,
              'uploadedPath': _serverPath,
              'uploadCategory': 'document',
              'uploadFileName': 'report.pdf',
              'uploadMimeType': 'application/pdf',
              'uploadSizeBytes': 3,
              'uploadUrl': dead.capabilityUrl,
              'uploadUrlExpiresAt': 1,
              'uploadPutAcknowledged': false,
            },
          ),
        );

        // The replay: the dead bearer must not move a single byte, and the
        // device must acquire a FRESH capability under current authority.
        await service.replayQueued(queue.pending.single);
        expect(dead.received, isEmpty, reason: 'no byte on a dead bearer');
        expect(fresh.received, hasLength(1));
        expect(fresh.received.single, const [1, 2, 3]);
        expect(api.reservations, 1, reason: 'exactly one fresh reservation');

        // The durable record now names the FRESH capability with a live
        // lifetime: the dead bearer was dropped, not replayed.
        final fields = await _storedPayloadFields(db);
        expect(fields['uploadUrl'], fresh.capabilityUrl);
        expect(fields['uploadUrlExpiresAt'] as int, greaterThan(0));
        expect(fields['uploadPutAcknowledged'], isTrue);

        // The shipped capability type never prints its URL, so it cannot
        // reach a log or a crash report.
        final capability = TransferCapability(
          url: 'https://storage.test/object?token=signed-secret',
          expiresAt: DateTime.utc(2026, 11, 12, 10, 5),
        );
        expect(capability.toString(), isNot(contains('token')));
        expect(capability.toString(), isNot(contains('storage')));
        expect(capability.toString(), isNot(contains('signed-secret')));

        // Nothing durable in the shipped upload checkpoint store can hold the
        // capability, a path or a header: the table has no such column.
        final checkpointStore = DriftFileUploadCheckpointStore(db);
        await checkpointStore.save(
          const files_checkpoint.FileUploadCheckpoint(
            reservationRef: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
            acknowledgedOffset: 0,
            tenantId: 'tenant-1',
            principalId: 'user-1',
          ),
        );
        final rows = await db
            .customSelect('SELECT * FROM file_upload_checkpoints')
            .get();
        expect(rows, hasLength(1));
        expect(rows.single.data.keys.toSet(), {
          'reservation_ref',
          'acknowledged_offset',
          'tenant_id',
          'principal_id',
          'updated_at',
        });
        final dumped = rows.single.data.toString();
        expect(dumped, isNot(contains('token')));
        expect(dumped, isNot(contains('https')));
        expect(dumped, isNot(contains(_serverPath)));
      },
    );
  });

  group(
    '$_legal US-26.7 on the device half of the row (NOT_PROVEN: the '
    'jurisdiction and data-class evidence admission is server-owned and '
    'the custody activation it gates depends on the not-yet-accepted '
    'ADR-012 decision)',
    () {
    test(
      '$_legal US-26.7 NOT_PROVEN (the jurisdiction and data-class evidence '
      'admission is server-owned and the native custody activation it gates '
      'depends on the not-yet-accepted ADR-012 decision): with no approved '
      'jurisdiction evidence nothing enables, the release profile admits no '
      'native capability, the unrelated safe capabilities stay listed and '
      'intact, and the reconciliation path for an initiated effect stays '
      'available',
      () async {
        // No approved at-rest representation exists, so the custody switch is
        // disabled for every build and is never release eligible.
        expect(approvedNativeCustodyProfiles, isEmpty);
        for (final profile in ['', 'refresh-only', 'FIRST_SCHOOL_PORTAL_V1']) {
          final activation = NativeCustodyActivation.evaluate(
            profileValue: profile,
            debugBuild: false,
          );
          expect(activation.enabled, isFalse, reason: profile);
          expect(activation.releaseEligible, isFalse, reason: profile);
        }

        // The active release profile admits no native capability at all: the
        // dependent capability cannot enable or initiate a new effect.
        const boundary = NativeOfflineBoundary.firstSchoolPortalV1;
        expect(boundary.operations, isEmpty);
        expect(boundary.offlineOperationIds(), isEmpty);
        for (final operationId in nativeCatalogueOperationIds()) {
          expect(boundary.mayQueue(operationId), isFalse, reason: operationId);
          expect(
            boundary.stateOf(operationId, online: true),
            NativeOperationState.absent,
            reason: operationId,
          );
          expect(
            boundary.stateOf(operationId, online: false),
            NativeOperationState.absent,
            reason: operationId,
          );
        }

        // Unrelated safe capabilities stay available: the closed catalogue
        // still lists every record kind, so an evidence gap never deletes or
        // narrows a capability.
        expect(nativeCatalogueOperationIds(), isNotEmpty);
        for (final operationId in nativeCatalogueOperationIds()) {
          expect(catalogueEntryFor(operationId), isNotNull, reason: operationId);
        }

        // The least-privileged reconciliation path for an ALREADY INITIATED
        // effect stays available: a revoked capability locks a new effect,
        // but an effect that was already initiated is reconciled under its
        // own bound key instead of being dropped or applied twice.
        const initiated = TypedOperationRecord(
          intentId: 'intent-1',
          catalogueOperationId: NativeCatalogueOperation.attendanceCommit,
          idempotencyKey:
              '${NativeCatalogueOperation.attendanceCommit}:intent-1',
          state: OutboxState.indeterminate,
          isReconciliation: true,
          effectInitiated: true,
        );
        const newEffect = TypedOperationRecord(
          intentId: 'intent-1',
          catalogueOperationId: NativeCatalogueOperation.attendanceCommit,
          idempotencyKey:
              '${NativeCatalogueOperation.attendanceCommit}:intent-1',
          state: OutboxState.pending,
        );
        const revoked = ReplayFacts(
          entitlementValid: false,
          profileValid: true,
          providerGateOpen: true,
          withinCompatibilityWindow: true,
        );
        expect(decideReplay(initiated, revoked), ReplayDecision.reconcileOnly);
        expect(decideReplay(newEffect, revoked), ReplayDecision.lock);
      },
    );
  });
}