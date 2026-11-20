// Feature 28 rows FR-001..FR-006 (BP-COUNTRY-PROFILE-EVIDENCE-001), client
// side: the native boundary, the typed unavailable outcome and the real API
// client. Only the network boundary is faked.
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/native_offline_boundary.dart';
import 'package:brightpath/core/offline/native_operation_catalogue.dart';
import 'package:brightpath/core/offline/profile_unavailable_outcome.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/offline_admission_fixtures.dart';
import 'sync_service_test_helpers.dart';

class _DisabledApi extends ApiClient {
  _DisabledApi() : super(storage: FakeSecureStorage());
  int calls = 0;

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    calls++;
    final request = RequestOptions(path: path);
    throw DioException(
      requestOptions: request,
      response: Response<dynamic>(
        requestOptions: request,
        statusCode: 404,
        data: <String, Object?>{
          'error': <String, Object?>{'code': releaseOperationDisabledCode},
        },
      ),
      type: DioExceptionType.badResponse,
    );
  }
}

void main() {
  const attendance = NativeCatalogueOperation.attendanceCommit;

  test('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-001: offline capability is admitted '
      'only for the named operation with its evidence envelope', () {
    final boundary = admitOnly(attendance);
    expect(boundary.offlineOperationIds(), [attendance]);
    expect(boundary.mayQueue(attendance), isTrue);
    for (final id in nativeCatalogueOperationIds().where(
      (i) => i != attendance,
    )) {
      expect(boundary.mayQueue(id), isFalse, reason: id);
    }
    // Admitted offline:true without an evidence envelope promises nothing.
    const bare = NativeOfflineBoundary(
      profileId: 'TEST_NO_ENVELOPE',
      operations: [
        NativeAdmittedOperation(
          catalogueOperationId: attendance,
          offline: true,
          effectfulProvider: false,
        ),
      ],
    );
    expect(bare.mayQueue(attendance), isFalse);
    expect(bare.offlineOperationIds(), isEmpty);
  });

  test('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-002: one profile admitting an '
      'operation widens nothing for another profile or operation', () {
    final wide = admitAllCatalogueBoundary;
    expect(wide.mayQueue(attendance), isTrue);
    const v1 = NativeOfflineBoundary.firstSchoolPortalV1;
    expect(v1.mayQueue(attendance), isFalse);
    expect(v1.offlineOperationIds(), isEmpty);
    final one = admitOnly(attendance);
    expect(
      one.stateOf(NativeCatalogueOperation.gradeRecord, online: true),
      NativeOperationState.absent,
    );
    expect(one.profileId, isNot(v1.profileId));
  });

  test('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-003: an unadmitted operation is '
      'absent online and offline and the coded refusal is recognised', () {
    final one = admitOnly(attendance);
    for (final online in [true, false]) {
      expect(
        one.stateOf(NativeCatalogueOperation.gradeRecord, online: online),
        NativeOperationState.absent,
      );
      expect(
        one.entryStatus(NativeCatalogueOperation.gradeRecord, online: online),
        isNull,
      );
    }
    final request = RequestOptions(path: '/x');
    DioException coded(String code, int status) => DioException(
      requestOptions: request,
      response: Response<dynamic>(
        requestOptions: request,
        statusCode: status,
        data: {
          'error': {'code': code},
        },
      ),
    );
    expect(
      isProfileUnavailableError(coded(releaseOperationDisabledCode, 404)),
      isTrue,
    );
    expect(isProfileUnavailableError(coded('ENTITY.NOT_FOUND', 404)), isFalse);
  });

  test('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-003 attention visibility: a refused intent stays visible '
      'in attention, never discarded or hidden', () async {
    final api = _DisabledApi();
    final queue = await makeQueue([makeOp(id: 'intent-9')]);
    await SyncService(
      enabledLegacyOperations: kTestEnabledLegacyReplays,
      api: api,
      queue: queue,
    ).processQueue();
    expect(queue.all, hasLength(1));
    expect(queue.pendingCount, 0);
    expect(queue.failedCount, 1);
    expect(isProfileUnavailableOperation(queue.all.single), isTrue);
    expect(queue.all.single.id, 'intent-9');
  });

  test('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-005: the real API client sends no '
      'country, locale or profile selector', () {
    final headers = ApiClient(storage: FakeSecureStorage()).dio.options.headers;
    final keys = headers.keys.map((k) => k.toLowerCase()).toList();
    for (final key in keys) {
      expect(key, isNot(contains('country')));
      expect(key, isNot(contains('locale')));
      expect(key, isNot(contains('language')));
      expect(key, isNot(contains('profile')));
    }
    expect(keys, contains('x-brightpath-surface'));
  });

  test(
    'BP-COUNTRY-PROFILE-EVIDENCE-001 FR-006: the boundary statement is none '
    'where the profile has no offline-capable portion, cohort-bound else',
    () {
      const v1 = NativeOfflineBoundary.firstSchoolPortalV1;
      expect(v1.offlineOperationIds(), isEmpty);
      for (final id in nativeCatalogueOperationIds()) {
        expect(v1.deviceLossRpoFor(id), isNull, reason: id);
      }
      final one = admitOnly(attendance);
      expect(
        one.deviceLossRpoFor(attendance),
        'Unsynced work on a lost device is not recoverable.',
      );
      expect(
        one.deviceLossRpoFor(NativeCatalogueOperation.gradeRecord),
        isNull,
      );
    },
  );
}
