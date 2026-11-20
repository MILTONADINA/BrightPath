import 'dart:typed_data';

import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/database/app_database.dart';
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
    'BP-FILE-TRANSFER-001 US-26.6 NOT_PROVEN (revocation or narrowing before issue, before reacquire and between chunks untested; reacquire-denial checkpoint delete survives mutation): interrupted bytes retain only a '
    'principal-bound Drift checkpoint and reacquire an exact fresh capability',
    () async {
      final db = AppDatabase(NativeDatabase.memory());
      addTearDown(db.close);
      final api = Dio(BaseOptions(baseUrl: 'https://api.test'));
      final bytes = Dio();
      addTearDown(() => api.close(force: true));
      addTearDown(() => bytes.close(force: true));
      const ref = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
      final now = DateTime.utc(2030);
      final urls = <String>[];
      final requests = <RequestOptions>[];
      var confirms = 0;
      api.interceptors.add(
        InterceptorsWrapper(
          onRequest: (r, h) {
            requests.add(r);
            if (r.path.endsWith('/confirm')) {
              confirms++;
              h.resolve(
                Response<Object?>(
                  requestOptions: r,
                  data: {
                    'state': 'QUARANTINED',
                    'file_id': 'file-1',
                  },
                ),
              );
              return;
            }
            final url =
                'https://storage.test/exact-object?token=${urls.length}';
            urls.add(url);
            h.resolve(
              Response<Object?>(
                requestOptions: r,
                data: {
                  'reservation_ref': ref,
                  'offset': 0,
                  'capability': {
                    'url': url,
                    'expires_at':
                        now.add(const Duration(minutes: 1)).toIso8601String(),
                  },
                },
              ),
            );
          },
        ),
      );
      final puts = <RequestOptions>[];
      bytes.interceptors.add(
        InterceptorsWrapper(
          onRequest: (r, h) {
            puts.add(r);
            if (puts.length == 1) {
              h.reject(
                DioException(
                  requestOptions: r,
                  type: DioExceptionType.connectionError,
                ),
              );
            } else {
              h.resolve(Response<void>(requestOptions: r, statusCode: 200));
            }
          },
        ),
      );
      const principal =
          FileUploadPrincipal(tenantId: 't-1', principalId: 'u-1');
      FileUploadClient client(FileUploadPrincipal p) => FileUploadClient(
            transport: FileReservationDioTransport(api),
            transfer: DirectFileByteTransfer(dio: bytes),
            checkpoints: DriftFileUploadCheckpointStore(db),
            principal: p,
            clock: () => now,
          );
      final payload = FileUploadPayload(
        bytes: Uint8List.fromList([1, 2, 3]),
        contentType: 'application/pdf',
      );
      await expectLater(
        client(principal).upload(
          purpose: 'document',
          scopeRef: 'school-1',
          intentId: 'intent-1',
          payload: payload,
        ),
        throwsA(isA<FileTransferFailed>()),
      );
      expect(confirms, 0);
      final checkpoint = await DriftFileUploadCheckpointStore(db).load(ref);
      expect(checkpoint!.acknowledgedOffset, 0);
      expect(checkpoint.belongsTo(principal), isTrue);
      final persisted = await db
          .customSelect(
            'SELECT * FROM file_upload_checkpoints',
          )
          .get();
      expect(persisted, hasLength(1));
      for (final url in urls) {
        expect(persisted.single.data.toString(), isNot(contains(url)));
      }
      expect(persisted.single.data.toString(), isNot(contains('token=')));
      // Reconstruct the real client and store, not a physical-process proof.
      final outcome = await client(principal).resume(ref, payload);
      expect(outcome, isA<FileUploadQuarantined>());
      expect((outcome as FileUploadQuarantined).fileId, 'file-1');
      expect(urls, hasLength(2));
      expect(urls.first, isNot(urls.last));
      expect(puts.map((r) => r.uri.toString()).toList(), urls);
      expect(puts.every((r) => r.method == 'PUT'), isTrue);
      expect(
        puts.every((r) => !r.headers.containsKey('Authorization')),
        isTrue,
      );
      expect(confirms, 1);
      expect(requests[1].path, '/files/reservations/$ref/reacquire');
      expect(requests[1].data, {'offset': 0});
      expect(await DriftFileUploadCheckpointStore(db).load(ref), isNull);

      await DriftFileUploadCheckpointStore(db).save(checkpoint);
      final beforeSwap = requests.length;
      final denied = await client(
        const FileUploadPrincipal(
          tenantId: 't-2',
          principalId: 'u-2',
        ),
      ).resume(ref, payload);
      expect((denied as FileUploadDenied).code, 'FILE.PRINCIPAL.CHANGED');
      expect(requests.length, beforeSwap);
      expect(await DriftFileUploadCheckpointStore(db).load(ref), isNull);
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
