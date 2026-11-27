// US-33.5 (BP-SECURITY-OPERATION-PRIVACY-AC-001): visitor, round and incident
// records stay distinct and minimum. The round surface reads no visitor or
// incident data; the visitor entry sends only procedure-required fields, is
// online-only, and a denial reveals no existence.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/security/data/round_observation_api.dart';
import 'package:brightpath/features/security/data/visitor_entry_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

class _FakeApi extends ApiClient {
  _FakeApi() : super(storage: FakeSecureStorage());

  final paths = <String>[];
  final bodies = <dynamic>[];
  Object? failWith;

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    paths.add(path);
    final data = path.endsWith('round-assignments')
        ? {'data': <Object>[], 'has_more': false, 'next_cursor': null}
        : {
            'round_id': 'r-1',
            'window_start': '2026-11-12T05:00:00.000Z',
            'window_end': '2026-11-12T07:00:00.000Z',
            'required_checkpoints': ['Gate A'],
            'state': 'incomplete',
            'progress': '0 of 1 checkpoints observed',
            'observed': 0,
            'required': 1,
            'missing': ['Gate A'],
            'observations': <Object>[],
          };
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: data as T,
    );
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    paths.add(path);
    bodies.add(data);
    if (failWith != null) throw failWith!;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

DioException _refusal(int status, String code, [Object? details]) {
  final options = RequestOptions(path: '/x');
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response(
      requestOptions: options,
      statusCode: status,
      data: {'code': code, 'message': 'refused', 'details': details},
    ),
  );
}

void main() {
  test('the round surface calls only round endpoints', () async {
    final api = _FakeApi();
    final rounds = RoundObservationApi(api);
    await rounds.fetchAssignments();
    await rounds.fetchRound('r-1');
    for (final p in api.paths) {
      expect(p.contains('visitor'), isFalse, reason: p);
      expect(p.contains('incident'), isFalse, reason: p);
    }
  });

  test('a visitor entry sends name, purpose and host only', () async {
    final api = _FakeApi();
    final result = await VisitorEntryApi(api).register(
      id: '33333333-3333-4333-8333-333333333333',
      visitorName: ' Ama ',
      purpose: 'Parent meeting',
      hostName: 'Class teacher',
    );
    expect(result, isA<VisitorEntryRecorded>());
    expect(api.paths.single, '/security-ops/visitor-entries');
    expect((api.bodies.single as Map).keys.toSet(), {
      'id',
      'visitor_name',
      'purpose',
      'host_name',
    });
  });

  test(
    'identity fields appear only when the procedure requires them',
    () async {
      final api = _FakeApi()
        ..failWith = _refusal(422, 'SECURITY.VISITOR.IDENTITY_REQUIRED', {
          'fields': ['phone', 'officer_id'],
        });
      final result = await VisitorEntryApi(api).register(
        id: '33333333-3333-4333-8333-333333333333',
        visitorName: 'Ama',
        purpose: 'Delivery',
      );
      expect(result, isA<VisitorEntryIdentityRequired>());
      expect((result as VisitorEntryIdentityRequired).fields, ['phone']);
    },
  );

  test('an unknown identity field is never sent', () async {
    final api = _FakeApi();
    await VisitorEntryApi(api).register(
      id: '33333333-3333-4333-8333-333333333333',
      visitorName: 'Ama',
      purpose: 'Delivery',
      procedureFields: const {'national_id_photo': 'x', 'phone': '0200'},
    );
    final body = api.bodies.single as Map;
    expect(body.containsKey('national_id_photo'), isFalse);
    expect(body['phone'], '0200');
  });

  test('offline: the entry is not queued and reports unavailable', () async {
    final api = _FakeApi()
      ..failWith = DioException(
        requestOptions: RequestOptions(path: '/x'),
        type: DioExceptionType.connectionError,
      );
    final result = await VisitorEntryApi(api).register(
      id: '33333333-3333-4333-8333-333333333333',
      visitorName: 'Ama',
      purpose: 'Delivery',
    );
    expect(result, isA<VisitorEntryUnavailable>());
  });

  test('a denial is neutral and typed by code', () {
    final r = classifyVisitorEntryError(
      _refusal(403, 'SECURITY.CAPABILITY.REQUIRED'),
    );
    expect(r, isA<VisitorEntryRefused>());
  });
}
