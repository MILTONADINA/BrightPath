import 'dart:typed_data';

import 'package:brightpath/core/database/app_database.dart'
    hide FileUploadCheckpoint;
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/features/files/data/drift_file_upload_checkpoint_store.dart';
import 'package:brightpath/features/files/data/file_reservation_dio_transport.dart';

import 'package:brightpath/features/files/data/file_upload_checkpoint.dart';
import 'package:brightpath/features/files/data/file_upload_client.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

// Whole-row gaps remain explicit: a native PUT cannot prove the NestJS
// proxy's boundary reauthorization, legacy queue custody, or counsel evidence.
// Sources: feature 26 FR-010/012/013, US-26.7; BLUEPRINT 11.6, 12.7,
// 14.7 and 15.5. These tests intentionally earn no requirement-row credit.
const _ref = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const _owner = FileUploadPrincipal(tenantId: 'tenant-a', principalId: 'user-a');
final _now = DateTime.utc(2030);
final _payload = FileUploadPayload(
  bytes: Uint8List.fromList([1, 2, 3]),
  contentType: 'application/pdf',
);

class _Harness {
  final db = AppDatabase(NativeDatabase.memory());
  final api = Dio(BaseOptions(baseUrl: 'https://api.test'));
  final bytes = Dio();
  final calls = <RequestOptions>[];
  int puts = 0;

  _Harness() {
    // Only HTTP is faked; parsing, expiry, client and persistence are real.
    api.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          calls.add(request);
          handler.resolve(
            Response<Object?>(
              requestOptions: request,
              data: {
                'reservation_ref': _ref,
                'offset': 0,
                'capability': {
                  'url': 'https://storage.test/exact-object?token=secret',
                  'expires_at': _now.toIso8601String(),
                },
              },
            ),
          );
        },
      ),
    );
    bytes.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          puts++;
          handler.resolve(
            Response<void>(requestOptions: request, statusCode: 200),
          );
        },
      ),
    );
    addTearDown(() async {
      api.close();
      bytes.close();
      await db.close();
    });
  }

  DriftFileUploadCheckpointStore get store =>
      DriftFileUploadCheckpointStore(db);

  FileUploadClient client([FileUploadPrincipal principal = _owner]) =>
      FileUploadClient(
        transport: FileReservationDioTransport(api),
        transfer: DirectFileByteTransfer(dio: bytes),
        checkpoints: store,
        principal: principal,
        clock: () => _now,
      );

  Future<FileUploadOutcome> upload() => client().upload(
        purpose: 'document',
        scopeRef: 'school-a',
        intentId: 'intent-a',
        payload: _payload,
      );
}

void main() {
  test(
    'BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN '
    '(NestJS proxy boundary reauthorization is outside the native PUT path)',
    () async {
      final h = _Harness();
      final result = await h.upload();
      expect((result as FileUploadDenied).code, 'FILE.CAPABILITY.EXPIRED');
      expect(h.puts, 0);
      expect(h.calls.map((call) => call.path), ['/files/reservations']);
      expect((await h.store.load(_ref))!.acknowledgedOffset, 0);
    },
  );

  test(
    'BP-FILE-TRANSFER-001 FR-012: the durable upload checkpoint keeps only '
    'the reservation reference, offset and owner, never a URL or a token',
    () async {
      final h = _Harness();
      await h.upload();
      final rows = await h.db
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
      expect(rows.single.data.toString(), isNot(contains('https://')));
      expect(rows.single.data.toString(), isNot(contains('token=')));
      expect((await h.store.load(_ref))!.reservationRef, _ref);
    },
  );

  test(
    'BP-FILE-TRANSFER-001 FR-013 NOT_PROVEN '
    '(object scope range replay and provider-loss enforcement needs server evidence)',
    () async {
      final h = _Harness();
      await h.store.save(
        const FileUploadCheckpoint(
          reservationRef: _ref,
          acknowledgedOffset: 0,
          tenantId: 'tenant-a',
          principalId: 'user-a',
        ),
      );
      const switched = FileUploadPrincipal(
        tenantId: 'tenant-b',
        principalId: 'user-a',
      );
      final result = await h.client(switched).resume(_ref, _payload);
      expect((result as FileUploadDenied).code, 'FILE.PRINCIPAL.CHANGED');
      expect(h.calls, isEmpty);
      expect(h.puts, 0);
      expect(await h.store.load(_ref), isNull);
    },
  );

  test(
    'BP-LEGAL-001 US-26.7 NOT_PROVEN '
    '(jurisdiction data-class evidence and independent reconciliation admission are server-owned)',
    () {
      const boundary = NativeOfflineBoundary.firstSchoolPortalV1;
      expect(boundary.operations, isEmpty);
      expect(boundary.offlineOperationIds(), isEmpty);
      expect(boundary.mayQueue(paymentSettlementOperationId), isFalse);
      for (final online in [false, true]) {
        expect(
          boundary.stateOf(paymentSettlementOperationId, online: online),
          NativeOperationState.absent,
        );
      }
    },
  );
}
