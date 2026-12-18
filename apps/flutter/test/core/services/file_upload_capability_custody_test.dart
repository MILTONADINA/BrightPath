// Feature 26 BP-FILE-TRANSFER-001 FR-012/FR-013 client custody proofs.
//
// A reserved upload may persist only a non-authorizing checkpoint. The signed
// capability and the server-selected bucket path live in process memory for one
// attempt; after a restart the client reacquires under current authority.
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart'
    hide FileUploadCheckpoint, SyncOperation;
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/services/file_upload_service.dart';
import 'package:drift/native.dart';

import '../../helpers/fake_secure_storage.dart';
import '../offline/sync_service_test_helpers.dart' show InMemorySyncQueueLock;

/// Records every capability handed to a byte transfer, so a test can prove a
/// previous URL is never replayed. No real storage or backend is touched.
class _RecordingProtocol implements FileUploadProtocol {
  _RecordingProtocol({
    required this.capabilities,
    this.failPutCalls = const {},
    this.refuseReserveCalls = const {},
  });

  final List<String> capabilities;
  final Set<int> failPutCalls;
  final Set<int> refuseReserveCalls;

  final List<String> events = [];
  final List<String> putUrls = [];
  int reserveCalls = 0;
  int confirmCalls = 0;

  @override
  Future<FileUploadCheckpoint> reserve(
    File file, {
    String? context,
    bool preserveDioException = false,
  }) async {
    reserveCalls++;
    events.add('reserve#$reserveCalls');
    if (refuseReserveCalls.contains(reserveCalls)) {
      throw DioException.badResponse(
        statusCode: 403,
        requestOptions: RequestOptions(path: '/files/upload-url'),
        response: Response<Map<String, dynamic>>(
          requestOptions: RequestOptions(path: '/files/upload-url'),
          statusCode: 403,
          data: const {
            'error': {'code': 'FILE.FORBIDDEN'},
          },
        ),
      );
    }
    final index = reserveCalls <= capabilities.length
        ? reserveCalls - 1
        : capabilities.length - 1;
    return FileUploadCheckpoint(
      category: 'chat_attachment',
      fileName: 'camera.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: await file.length(),
      path: 'tenant/uploads/object-$reserveCalls',
      uploadUrl: capabilities[index],
      uploadUrlExpiresAt: DateTime.now()
          .add(const Duration(minutes: 10))
          .millisecondsSinceEpoch,
    );
  }

  @override
  Future<void> put(
    File file,
    FileUploadCheckpoint checkpoint, {
    void Function(UploadProgress)? onProgress,
    bool preserveDioException = false,
  }) async {
    final url = checkpoint.uploadUrl;
    putUrls.add(url ?? '');
    events.add('put#$reserveCalls');
    if (failPutCalls.contains(putUrls.length)) {
      throw DioException(
        requestOptions: RequestOptions(path: url ?? '/upload'),
        type: DioExceptionType.connectionError,
        message: 'connection closed before PUT response',
      );
    }
  }

  @override
  Future<String> confirm(
    FileUploadCheckpoint checkpoint, {
    bool preserveDioException = false,
  }) async {
    confirmCalls++;
    events.add('confirm#$reserveCalls');
    return 'file-id-1';
  }

  @override
  Future<String> fetchSignedUrl(
    String fileId, {
    bool preserveDioException = false,
  }) async =>
      'https://files.test/$fileId';
}

String _fakeCapability(String id) =>
    'https://uploads.test/object/sign/$id?sig=$id';

String _uniqueId(String prefix) =>
    prefix + DateTime.now().microsecondsSinceEpoch.toString();

/// The payload fields of the one durable Drift record of the queued upload,
/// read back through SQL rather than through the queue's in-memory snapshot.
Future<Map<String, Object?>> _storedPayloadFields(AppDatabase db) async {
  final rows = await db
      .customSelect(
        'SELECT payload_fields FROM offline_operation_records',
      )
      .get();
  expect(rows, hasLength(1));
  final encoded = rows.single.data['payload_fields'] as String;
  return Map<String, Object?>.from(
    (jsonDecode(encoded) as Map).cast<String, Object?>(),
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory sandbox;

  setUp(() async {
    sandbox = await Directory.systemTemp.createTemp('bp_upload_custody_');
  });

  tearDown(() async {
    if (sandbox.existsSync()) await sandbox.delete(recursive: true);
  });

  Future<SyncQueueManager> newQueue() async {
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    return queue;
  }

  FileUploadService newService({
    required SyncQueueManager queue,
    required FileUploadProtocol protocol,
    void Function()? onReconcile,
  }) =>
      FileUploadService(
        // Feature 27 FR-003: test admits the offline upload (V1 admits none).
        requireOfflineAdmission: (_) {},
        apiClient: ApiClient(storage: FakeSecureStorage()),
        isOnline: () => true,
        syncQueue: queue,
        currentTenantId: () => 'tenant-1',
        currentUserId: () => 'user-1',
        protocol: protocol,
        outbox: FileUploadOutbox(directory: () async => sandbox),
        reconcile: (_, __) async => onReconcile?.call(),
      );

  test(
      'BP-FILE-TRANSFER-001 FR-012 NOT_PROVEN (client queue only; server-side '
      'metadata custody and exact-capability transfer unproven): '
      'a reservation persists no uploadUrl, expiry, '
      'bucket path or URL fragment', () async {
    final reservationId = _uniqueId('resv');
    final capability = _fakeCapability(reservationId);
    final source = File('${sandbox.path}/camera.jpg')
      ..writeAsBytesSync(const [9, 8, 7, 6]);

    final inMemory = FileUploadCheckpoint(
      category: 'chat_attachment',
      fileName: 'camera.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 4,
      path: 'tenant/uploads/$reservationId',
      uploadUrl: capability,
      uploadUrlExpiresAt: 1,
    );
    for (final patch in [
      inMemory.toReservationPatch(),
      inMemory.toUploadedPatch(),
    ]) {
      expect(patch.containsKey('uploadUrl'), isFalse);
      expect(patch.containsKey('uploadUrlExpiresAt'), isFalse);
      expect(patch.containsKey('uploadedPath'), isFalse);
      expect(patch.toString().contains(reservationId), isFalse);
    }
    expect(inMemory.toReservationPatch()['uploadSizeBytes'], 4);

    final protocol = _RecordingProtocol(
      capabilities: [capability],
      failPutCalls: {1},
    );
    final queue = await newQueue();
    final service = newService(queue: queue, protocol: protocol);

    await expectLater(
      service.upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );

    final data = queue.pending.single.data;
    for (final key in ['uploadUrl', 'uploadUrlExpiresAt', 'uploadedPath']) {
      expect(data.containsKey(key), isFalse, reason: key);
    }
    final durable = data.toString();
    expect(durable.contains(reservationId), isFalse);
    expect(durable.contains('uploads.test'), isFalse);
    expect(data['uploadCategory'], 'chat_attachment');
    expect(data['uploadSizeBytes'], 4);
    expect(data['uploadPutAcknowledged'], isFalse);
  });

  test(
      'BP-FILE-TRANSFER-001 FR-013 NOT_PROVEN (object/scope swap, range '
      'replay and provider loss need server evidence): '
      'a restored checkpoint reacquires a '
      'capability before any byte transfer and never reuses the old URL',
      () async {
    final firstId = _uniqueId('resv');
    final secondId = _uniqueId('resv2');
    final firstCapability = _fakeCapability(firstId);
    final secondCapability = _fakeCapability(secondId);
    final source = File('${sandbox.path}/resume.jpg')
      ..writeAsBytesSync(const [1, 3, 5, 7]);

    final protocol = _RecordingProtocol(
      capabilities: [firstCapability, secondCapability],
      failPutCalls: {1},
    );
    final queue = await newQueue();
    await expectLater(
      newService(queue: queue, protocol: protocol)
          .upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );
    final operation = queue.pending.single;
    expect(operation.data.toString().contains(firstId), isFalse);

    // A new service models process restart: no in-memory capability survives.
    await newService(queue: queue, protocol: protocol).replayQueued(operation);

    expect(protocol.reserveCalls, 2);
    expect(protocol.putUrls, [firstCapability, secondCapability]);
    expect(protocol.putUrls[1], isNot(firstCapability));
    expect(
      protocol.events,
      ['reserve#1', 'put#1', 'reserve#2', 'put#2', 'confirm#2'],
      reason: 'resume reserves before it transfers',
    );
    expect(protocol.confirmCalls, 1);
  });

  test(
      'BP-FILE-TRANSFER-001 FR-013 NOT_PROVEN (object/scope swap, range '
      'replay and provider loss need server evidence): '
      'a refused capability reacquisition leaves '
      'the upload unconfirmed', () async {
    final capability = _fakeCapability(_uniqueId('resv'));
    final source = File('${sandbox.path}/refused.jpg')
      ..writeAsBytesSync(const [2, 4, 6, 8]);

    final protocol = _RecordingProtocol(
      capabilities: [capability],
      failPutCalls: {1},
      refuseReserveCalls: {2},
    );
    final queue = await newQueue();
    await expectLater(
      newService(queue: queue, protocol: protocol)
          .upload(source, context: 'message'),
      throwsA(isA<FileUploadOfflineException>()),
    );
    final operation = queue.pending.single;

    var reconcileCalls = 0;
    await expectLater(
      newService(
        queue: queue,
        protocol: protocol,
        onReconcile: () => reconcileCalls++,
      ).replayQueued(operation),
      throwsA(
        isA<DioException>()
            .having((e) => e.response?.statusCode, 'status', 403),
      ),
    );

    final retained = queue.all.single;
    expect(retained.data.containsKey('confirmedFileId'), isFalse);
    expect(retained.status, SyncStatus.pending);
    expect(queue.all, hasLength(1), reason: 'the operation is not completed');
    expect(protocol.confirmCalls, 0);
    expect(protocol.putUrls, [capability]);
    expect(reconcileCalls, 0, reason: 'never success, never reconciled');
    expect(
      File(retained.data['filePath'] as String).existsSync(),
      isTrue,
      reason: 'staged bytes are retained for the owner to retry',
    );
  });

  test(
      'BP-FILE-TRANSFER-001 FR-013 NOT_PROVEN (object/scope swap, range '
      'replay and provider loss need server evidence): '
      'a legacy record carrying uploadUrl is never '
      'replayed from it', () async {
    final legacyId = _uniqueId('legacy');
    final legacyCapability = _fakeCapability(legacyId);
    final freshCapability = _fakeCapability(_uniqueId('fresh'));
    final source = File('${sandbox.path}/legacy.jpg')
      ..writeAsBytesSync(const [4, 2, 1, 9]);

    final operation = SyncOperation(
      id: 'legacy-capability-upload',
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: 'legacy-capability-upload',
      tenantId: 'tenant-1',
      userId: 'user-1',
      data: {
        'filePath': source.path,
        'uploadUrl': legacyCapability,
        // Unexpired on purpose: a stored capability must be refused because it
        // was persisted, not merely because it has expired.
        'uploadUrlExpiresAt':
            DateTime.now().add(const Duration(hours: 1)).millisecondsSinceEpoch,
        'uploadedPath': 'tenant/uploads/legacy-object',
        'uploadCategory': 'chat_attachment',
        'uploadFileName': 'legacy.jpg',
        'uploadMimeType': 'image/jpeg',
        'uploadSizeBytes': 4,
        'uploadPutAcknowledged': true,
      },
    );
    final queue = await newQueue();
    await queue.enqueue(operation);
    final protocol = _RecordingProtocol(capabilities: [freshCapability]);

    await newService(queue: queue, protocol: protocol)
        .replayQueued(queue.pending.single);

    expect(protocol.reserveCalls, 1);
    expect(protocol.putUrls, [freshCapability]);
    expect(protocol.putUrls, isNot(contains(legacyCapability)));
    expect(protocol.confirmCalls, 1);
    expect(queue.all.single.data['confirmedFileId'], 'file-id-1');
    expect(queue.all.single.data['uploadPutAcknowledged'], isTrue);
  });

  test(
      'BP-FILE-TRANSFER-001 FR-012 NOT_PROVEN (client queue only; server-side '
      'metadata custody and exact-capability transfer unproven): '
      'replaying a legacy record scrubs its '
      'uploadUrl, uploadUrlExpiresAt and uploadedPath from the durable Drift '
      'record', () async {
    final legacyId = _uniqueId('legacy');
    final legacyCapability = _fakeCapability(legacyId);
    final freshCapability = _fakeCapability(_uniqueId('fresh'));
    final source = File('${sandbox.path}/scrub.jpg')
      ..writeAsBytesSync(const [3, 1, 4, 1]);

    final operation = SyncOperation(
      id: 'legacy-scrub-upload',
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: 'legacy-scrub-upload',
      tenantId: 'tenant-1',
      userId: 'user-1',
      organizationId: 'org-1',
      data: {
        'filePath': source.path,
        'uploadUrl': legacyCapability,
        // Unexpired on purpose: the scrub must not depend on expiry.
        'uploadUrlExpiresAt':
            DateTime.now().add(const Duration(hours: 1)).millisecondsSinceEpoch,
        'uploadedPath': 'tenant/uploads/legacy-object',
        'uploadCategory': 'chat_attachment',
        'uploadFileName': 'scrub.jpg',
        'uploadMimeType': 'image/jpeg',
        'uploadSizeBytes': 4,
        'uploadPutAcknowledged': false,
      },
    );
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final queue = SyncQueueManager(
      persistence: SyncQueueDriftStore(
        database: db,
        legacyStorage: FakeSecureStorage(),
        mayReplay: (_) => true,
      ),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    await queue.enqueue(operation);
    final protocol = _RecordingProtocol(capabilities: [freshCapability]);

    await newService(queue: queue, protocol: protocol)
        .replayQueued(queue.pending.single);

    // The device's own Drift row must not keep the legacy bearer, its expiry
    // or the server-selected object key after the replay (FR-012).
    final fields = await _storedPayloadFields(db);
    for (final key in legacyUploadCapabilityKeys) {
      expect(fields.containsKey(key), isFalse, reason: key);
    }
    expect(fields.toString().contains(legacyId), isFalse);
    expect(fields['uploadPutAcknowledged'], isTrue);
    expect(protocol.putUrls, [freshCapability]);
  });

  test(
      'BP-FILE-TRANSFER-001 FR-012 NOT_PROVEN (client queue only; server-side '
      'metadata custody and exact-capability transfer unproven): '
      'a legacy record already confirmed '
      '(confirmedFileId, so no reservation runs) is scrubbed too', () async {
    final legacyId = _uniqueId('confirmed');
    final source = File('${sandbox.path}/confirmed.jpg')
      ..writeAsBytesSync(const [2, 7, 1, 8]);
    final operation = SyncOperation(
      id: 'legacy-confirmed-upload',
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: 'legacy-confirmed-upload',
      tenantId: 'tenant-1',
      userId: 'user-1',
      organizationId: 'org-1',
      data: {
        'filePath': source.path,
        'confirmedFileId': 'file-confirmed',
        'uploadUrl': _fakeCapability(legacyId),
        'uploadUrlExpiresAt':
            DateTime.now().add(const Duration(hours: 1)).millisecondsSinceEpoch,
        'uploadedPath': 'tenant/uploads/legacy-confirmed',
        'uploadCategory': 'chat_attachment',
        'uploadFileName': 'confirmed.jpg',
        'uploadMimeType': 'image/jpeg',
        'uploadSizeBytes': 4,
        'uploadPutAcknowledged': true,
      },
    );
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    final queue = SyncQueueManager(
      persistence: SyncQueueDriftStore(
        database: db,
        legacyStorage: FakeSecureStorage(),
        mayReplay: (_) => true,
      ),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    await queue.enqueue(operation);
    final protocol = _RecordingProtocol(capabilities: const []);

    await newService(queue: queue, protocol: protocol)
        .replayQueued(queue.pending.single);

    expect(protocol.reserveCalls, 0);
    expect(protocol.putUrls, isEmpty);
    final fields = await _storedPayloadFields(db);
    for (final key in legacyUploadCapabilityKeys) {
      expect(fields.containsKey(key), isFalse, reason: key);
    }
    expect(fields.toString().contains(legacyId), isFalse);
  });

  test(
      'BP-FILE-TRANSFER-001 FR-013 NOT_PROVEN (object/scope swap, range '
      'replay and provider loss need server evidence): '
      'a restored checkpoint whose staged bytes '
      'changed is refused before any transfer', () async {
    final capability = _fakeCapability(_uniqueId('resv'));
    final source = File('${sandbox.path}/swapped.jpg')
      ..writeAsBytesSync(const [1, 2, 3, 4]);
    final operation = SyncOperation(
      id: 'swapped-bytes-upload',
      type: SyncOperationType.create,
      table: 'file_uploads',
      entityId: 'swapped-bytes-upload',
      tenantId: 'tenant-1',
      userId: 'user-1',
      data: {
        'filePath': source.path,
        'uploadCategory': 'chat_attachment',
        'uploadFileName': 'camera.jpg',
        'uploadMimeType': 'image/jpeg',
        'uploadSizeBytes': 99,
        'uploadPutAcknowledged': true,
      },
    );
    final queue = await newQueue();
    await queue.enqueue(operation);
    final protocol = _RecordingProtocol(capabilities: [capability]);

    await expectLater(
      newService(queue: queue, protocol: protocol)
          .replayQueued(queue.pending.single),
      throwsA(isA<FileUploadNonRetryableException>()),
    );

    expect(protocol.reserveCalls, 0);
    expect(protocol.putUrls, isEmpty);
    expect(protocol.confirmCalls, 0);
  });
}
