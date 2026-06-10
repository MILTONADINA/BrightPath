// ProviderContainer tests for the security Riverpod providers:
//   - securityApiProvider wires SecurityApi from apiClientProvider
//   - todayRoundsProvider / roundsProvider / incidentsProvider data paths
//   - error → graceful empty list (the catch branch) for all three

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/features/security/data/security_api.dart';
import 'package:brightpath/features/security/providers/security_providers.dart';

import '../../helpers/fake_secure_storage.dart';

/// Fake ApiClient recording GET paths; can return canned data or throw.
class _FakeApiClient extends ApiClient {
  final List<String> getPaths = [];
  dynamic nextGetData;
  bool shouldThrow = false;

  _FakeApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getPaths.add(path);
    if (shouldThrow) {
      throw DioException(
        requestOptions: RequestOptions(path: path),
        message: 'network down',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      data: nextGetData as T?,
      statusCode: 200,
    );
  }
}

ProviderContainer _container(_FakeApiClient api) {
  final container = ProviderContainer(
    overrides: [apiClientProvider.overrideWithValue(api)],
  );
  addTearDown(container.dispose);
  return container;
}

void main() {
  group('securityApiProvider', () {
    test('builds a SecurityApi from the shared apiClientProvider', () {
      final container = _container(_FakeApiClient());
      expect(container.read(securityApiProvider), isA<SecurityApi>());
    });
  });

  group('todayRoundsProvider', () {
    test('data path resolves today\'s rounds', () async {
      final api = _FakeApiClient()
        ..nextGetData = <String, dynamic>{
          'data': [
            <String, dynamic>{
              'id': 'round-1',
              'checkpoint': 'Main Gate',
              'status': 'clear',
            },
          ],
        };
      final container = _container(api);

      final rounds = await container.read(todayRoundsProvider.future);

      expect(api.getPaths, ['/security-ops/rounds/today']);
      expect(rounds, hasLength(1));
      expect(rounds.single.checkpoint, 'Main Gate');
    });

    test('error resolves to an empty list (graceful-empty contract)', () async {
      final api = _FakeApiClient()..shouldThrow = true;
      final container = _container(api);

      final rounds = await container.read(todayRoundsProvider.future);

      expect(rounds, isEmpty);
    });
  });

  group('roundsProvider', () {
    test('data path resolves all rounds', () async {
      final api = _FakeApiClient()
        ..nextGetData = [
          <String, dynamic>{'id': 'round-1', 'checkpoint': 'Reception'},
          <String, dynamic>{'id': 'round-2', 'checkpoint': 'Parking Lot'},
        ];
      final container = _container(api);

      final rounds = await container.read(roundsProvider.future);

      expect(api.getPaths, ['/security-ops/rounds']);
      expect(rounds, hasLength(2));
      expect(rounds.last.checkpoint, 'Parking Lot');
    });

    test('error resolves to an empty list (graceful-empty contract)', () async {
      final api = _FakeApiClient()..shouldThrow = true;
      final container = _container(api);

      final rounds = await container.read(roundsProvider.future);

      expect(rounds, isEmpty);
    });
  });

  group('incidentsProvider', () {
    test('data path resolves incidents', () async {
      final api = _FakeApiClient()
        ..nextGetData = <String, dynamic>{
          'data': [
            <String, dynamic>{
              'id': 'inc-1',
              'incident_type': 'Theft',
              'severity': 'high',
              'title': 'Stolen bike',
            },
          ],
        };
      final container = _container(api);

      final incidents = await container.read(incidentsProvider.future);

      expect(api.getPaths, ['/security-ops/incidents']);
      expect(incidents, hasLength(1));
      expect(incidents.single.title, 'Stolen bike');
    });

    test('error resolves to an empty list (graceful-empty contract)', () async {
      final api = _FakeApiClient()..shouldThrow = true;
      final container = _container(api);

      final incidents = await container.read(incidentsProvider.future);

      expect(incidents, isEmpty);
    });
  });
}
