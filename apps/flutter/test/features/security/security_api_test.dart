// Unit tests for SecurityApi against a fake ApiClient (no network, no
// platform channels — FakeSecureStorage backs the client):
//   - fetchRounds() hits /security-ops/rounds; fetchRounds(today: true) hits
//     /security-ops/rounds/today
//   - both the `{ data: [...] }` envelope AND a bare list parse
//   - non-list garbage and non-map entries resolve to an empty/filtered list
//   - fetchIncidents parses incidents
//   - createIncident POSTs the body verbatim to /security-ops/incidents

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/security/data/security_api.dart';

import '../../helpers/fake_secure_storage.dart';

/// Fake ApiClient recording every GET/POST and returning canned data.
class _FakeApiClient extends ApiClient {
  final List<String> getPaths = [];
  final List<({String path, dynamic data})> posts = [];

  /// Returned as `response.data` for the next GET.
  dynamic nextGetData;

  _FakeApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getPaths.add(path);
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      data: nextGetData as T?,
      statusCode: 200,
    );
  }

  @override
  Future<Response<T>> post<T>(String path, {dynamic data}) async {
    posts.add((path: path, data: data));
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 201,
    );
  }
}

const _roundJson = <String, dynamic>{
  'id': 'round-1',
  'checkpoint': 'Main Gate',
  'round_time': '2026-06-10T07:30:00.000Z',
  'status': 'clear',
};

const _incidentJson = <String, dynamic>{
  'id': 'inc-1',
  'incident_type': 'Theft',
  'severity': 'high',
  'title': 'Stolen bike',
  'location': 'Parking Lot',
};

void main() {
  late _FakeApiClient client;
  late SecurityApi api;

  setUp(() {
    client = _FakeApiClient();
    api = SecurityApi(client);
  });

  group('SecurityApi.fetchRounds', () {
    test('hits /security-ops/rounds and parses the { data: [...] } envelope',
        () async {
      client.nextGetData = <String, dynamic>{
        'data': [_roundJson],
      };

      final rounds = await api.fetchRounds();

      expect(client.getPaths, ['/security-ops/rounds']);
      expect(rounds, hasLength(1));
      expect(rounds.single.id, 'round-1');
      expect(rounds.single.checkpoint, 'Main Gate');
      expect(rounds.single.status, 'clear');
    });

    test('today: true hits /security-ops/rounds/today', () async {
      client.nextGetData = <String, dynamic>{'data': <dynamic>[]};

      final rounds = await api.fetchRounds(today: true);

      expect(client.getPaths, ['/security-ops/rounds/today']);
      expect(rounds, isEmpty);
    });

    test('parses a bare list response', () async {
      client.nextGetData = [
        _roundJson,
        const <String, dynamic>{'id': 'round-2', 'checkpoint': 'Reception'},
      ];

      final rounds = await api.fetchRounds();

      expect(rounds, hasLength(2));
      expect(rounds.last.checkpoint, 'Reception');
    });

    test('non-list garbage resolves to an empty list', () async {
      client.nextGetData = <String, dynamic>{'data': 'not-a-list'};
      expect(await api.fetchRounds(), isEmpty);

      client.nextGetData = 'totally wrong';
      expect(await api.fetchRounds(), isEmpty);

      client.nextGetData = null;
      expect(await api.fetchRounds(), isEmpty);
    });

    test('filters non-map entries out of the list', () async {
      client.nextGetData = <dynamic>[_roundJson, 'junk', 42, null];

      final rounds = await api.fetchRounds();

      expect(rounds, hasLength(1));
      expect(rounds.single.id, 'round-1');
    });
  });

  group('SecurityApi.fetchIncidents', () {
    test('hits /security-ops/incidents and parses the envelope', () async {
      client.nextGetData = <String, dynamic>{
        'data': [_incidentJson],
      };

      final incidents = await api.fetchIncidents();

      expect(client.getPaths, ['/security-ops/incidents']);
      expect(incidents, hasLength(1));
      expect(incidents.single.id, 'inc-1');
      expect(incidents.single.incidentType, 'Theft');
      expect(incidents.single.severity, 'high');
      expect(incidents.single.title, 'Stolen bike');
    });

    test('parses a bare list of incidents', () async {
      client.nextGetData = [_incidentJson];

      final incidents = await api.fetchIncidents();

      expect(incidents, hasLength(1));
      expect(incidents.single.location, 'Parking Lot');
    });
  });

  group('SecurityApi.createIncident', () {
    test('POSTs the body verbatim to /security-ops/incidents', () async {
      const body = <String, dynamic>{
        'incident_type': 'Trespassing',
        'severity': 'medium',
        'title': 'Stranger on campus',
        'description': 'Unknown adult near dorms',
        'location': 'Dormitory Block',
      };

      await api.createIncident(body);

      expect(client.posts, hasLength(1));
      expect(client.posts.single.path, '/security-ops/incidents');
      expect(client.posts.single.data, body);
      // tenant_id + officer_id are server-derived — never sent by the client.
      final sent = client.posts.single.data as Map<String, dynamic>;
      expect(sent.containsKey('tenant_id'), isFalse);
      expect(sent.containsKey('officer_id'), isFalse);
    });
  });
}
