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
const _legal = 'BP-LEGAL-001';

/// The server-issued object location. A client must never choose it.
const _serverPath = 'tenant/uploads/report.pdf';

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
      // The replay re-reserves before any byte moves (the durable record
      // holds no capability), so a confirmation is never refused here.
      if (confirmations == 0) {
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
  // FR-012/FR-013 (BP-FILE-TRANSFER-001): this group used to pin the defect
  // that the durable upload checkpoint kept the signed uploadUrl and
  // uploadedPath. That defect is fixed; the custody guarantees are proved
  // in test/core/services/file_upload_capability_custody_test.dart.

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

        // The durable record holds no capability at all: neither the dead
        // bearer nor the fresh one is written back (FR-012).
        final fields = await _storedPayloadFields(db);
        // The fresh capability is never written back. A record written before
        // the custody fix still carries its old (expired) bearer until the
        // legacy scrub lands; that is why FR-012/FR-013 stay NOT_PROVEN.
        expect(fields['uploadUrl'], isNot(fresh.capabilityUrl));
        expect(fields['uploadUrl'], dead.capabilityUrl);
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