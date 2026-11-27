import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/sync_payloads_field_ops.dart';
import 'package:brightpath/core/offline/sync_queue.dart' show SyncStatus;
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

class _ClinicReplayApi extends ApiClient {
  _ClinicReplayApi() : super(storage: FakeSecureStorage());

  final Map<String, Map<String, dynamic>> visits = {};
  final List<({String path, Map<String, dynamic> body})> posts = [];

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    final body = Map<String, dynamic>.from(data as Map);
    posts.add((path: path, body: body));
    final id = body['id'] as String;
    if (path == '/clinic-visits') {
      // Mirrors canonical create semantics: an existing client ID is a strict
      // acknowledgement, not an update of fields corrected after response loss.
      visits.putIfAbsent(id, () => Map<String, dynamic>.from(body));
    } else if (path == '/sync/record/clinic_visits') {
      visits[id] = {...?visits[id], ...body};
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}

const _visitId = '11111111-1111-4111-8111-111111111111';
const _studentId = '22222222-2222-4222-8222-222222222222';

void main() {
  test(
      '[R101 clinic regression] response-loss replay acknowledges the '
      'corrected committed visit', () async {
    final api = _ClinicReplayApi();
    api.visits[_visitId] = {
      'id': _visitId,
      'student_id': _studentId,
      'complaint': 'Headache corrected by nurse B',
      'diagnosis': 'Migraine corrected by nurse B',
      'status': 'discharged',
    };
    final stale = SyncFieldPayloads.clinicVisitOp(
      visitId: _visitId,
      studentId: _studentId,
      complaint: 'Stale headache from nurse A',
      diagnosis: 'Stale fever from nurse A',
      status: 'observation',
      tenantId: 'tenant-1',
      userId: 'nurse-a',
    );
    final queue = await makeQueue([stale]);

    expect(
        await SyncService(
                enabledLegacyOperations: kTestEnabledLegacyReplays,
                api: api,
                queue: queue,)
            .processQueue(),
        1,);

    expect(api.posts, hasLength(1));
    expect(api.posts.single.path, '/clinic-visits');
    expect(api.posts.single.body['id'], _visitId);
    expect(api.visits, hasLength(1));
    expect(api.visits[_visitId], {
      'id': _visitId,
      'student_id': _studentId,
      'complaint': 'Headache corrected by nurse B',
      'diagnosis': 'Migraine corrected by nurse B',
      'status': 'discharged',
    });
    expect(queue.all.single.status, SyncStatus.committed);
  });

  test('[R101 clinic preservation] a genuinely offline create replays once',
      () async {
    final api = _ClinicReplayApi();
    final operation = SyncFieldPayloads.clinicVisitOp(
      visitId: _visitId,
      studentId: _studentId,
      complaint: 'Offline tagged complaint',
      diagnosis: 'Offline tagged diagnosis',
      tenantId: 'tenant-1',
      userId: 'nurse-a',
    );
    final queue = await makeQueue([operation]);
    final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,);

    expect(await service.processQueue(), 1);
    expect(await service.processQueue(), 0);

    expect(api.posts, hasLength(1));
    expect(api.posts.single.path, '/clinic-visits');
    expect(api.visits, hasLength(1));
    expect(api.visits[_visitId]!['student_id'], _studentId);
    expect(api.visits[_visitId]!['complaint'], 'Offline tagged complaint');
    expect(api.visits[_visitId]!['diagnosis'], 'Offline tagged diagnosis');
    expect(queue.all.single.status, SyncStatus.committed);
  });

  test('[R101 clinic preservation] a versioned edit uses generic conflict sync',
      () async {
    final api = _ClinicReplayApi();
    api.visits[_visitId] = {
      'id': _visitId,
      'student_id': _studentId,
      'diagnosis': 'Old diagnosis',
    };
    final edit = SyncFieldPayloads.clinicVisitOp(
      visitId: _visitId,
      studentId: _studentId,
      complaint: 'Versioned complaint',
      diagnosis: 'Versioned correction',
      tenantId: 'tenant-1',
      userId: 'nurse-a',
      baseUpdatedAt: '2026-08-14T10:00:00.000Z',
    );
    final queue = await makeQueue([edit]);

    expect(
        await SyncService(
                enabledLegacyOperations: kTestEnabledLegacyReplays,
                api: api,
                queue: queue,)
            .processQueue(),
        1,);

    expect(api.posts, hasLength(1));
    expect(api.posts.single.path, '/sync/record/clinic_visits');
    expect(api.visits[_visitId]!['diagnosis'], 'Versioned correction');
    expect(
      api.visits[_visitId]!['_base_updated_at'],
      '2026-08-14T10:00:00.000Z',
    );
    expect(queue.all.single.status, SyncStatus.committed);
  });
}
