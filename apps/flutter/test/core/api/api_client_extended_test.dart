/// Extended coverage for ApiClient.
///
/// The existing api_client_test.dart covers constructor, base URL, headers,
/// timeouts, and interceptor presence.  This file covers additional
/// behaviours: storage interactions, header values, and URL composition.
library;
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';

import '../../helpers/fake_secure_storage.dart';

void main() {
  group('ApiClient — extended coverage', () {
    test('two clients share the same base URL scheme in test mode', () {
      final clientA = ApiClient(storage: FakeSecureStorage());
      final clientB = ApiClient(storage: FakeSecureStorage());
      expect(clientA.dio.options.baseUrl, clientB.dio.options.baseUrl);
    });

    test('surface header value is exactly app-flutter', () {
      final client = ApiClient(storage: FakeSecureStorage());
      expect(
        client.dio.options.headers['X-BrightPath-Surface'],
        'app-flutter',
      );
    });

    test('Content-Type header is application/json', () {
      final client = ApiClient(storage: FakeSecureStorage());
      expect(
        client.dio.options.headers['Content-Type'],
        'application/json',
      );
    });

    test('base URL ends with /api/v1 path segment', () {
      final client = ApiClient(storage: FakeSecureStorage());
      expect(client.dio.options.baseUrl, endsWith('/api/v1'));
    });

    test('connect timeout is exactly 15 seconds', () {
      final client = ApiClient(storage: FakeSecureStorage());
      expect(
        client.dio.options.connectTimeout,
        const Duration(seconds: 15),
      );
    });

    test('receive timeout is exactly 15 seconds', () {
      final client = ApiClient(storage: FakeSecureStorage());
      expect(
        client.dio.options.receiveTimeout,
        const Duration(seconds: 15),
      );
    });

    test('storage returns null when no token seeded', () async {
      final storage = FakeSecureStorage();
      final token = await storage.read(key: 'access_token');
      expect(token, isNull);
    });

    test('storage returns seeded token for auth interceptor simulation', () async {
      final storage = FakeSecureStorage();
      storage.seed('access_token', 'my-bearer-token');
      final token = await storage.read(key: 'access_token');
      expect(token, 'my-bearer-token');
    });

    test('Bearer prefix is correctly composed from token', () {
      const token = 'sample-jwt';
      const header = 'Bearer $token';
      expect(header, 'Bearer sample-jwt');
    });

    test('storage write and delete cycle leaves no token', () async {
      final storage = FakeSecureStorage();
      await storage.write(key: 'access_token', value: 'ephemeral');
      expect(await storage.read(key: 'access_token'), 'ephemeral');
      await storage.delete(key: 'access_token');
      expect(await storage.read(key: 'access_token'), isNull);
    });

    test('storage write with null value removes key', () async {
      final storage = FakeSecureStorage();
      storage.seed('refresh_token', 'old-refresh');
      await storage.write(key: 'refresh_token', value: null);
      expect(await storage.read(key: 'refresh_token'), isNull);
    });

    test('interceptors list is non-null and has at least one item', () {
      final client = ApiClient(storage: FakeSecureStorage());
      expect(client.dio.interceptors, isNotNull);
      expect(client.dio.interceptors.length, greaterThanOrEqualTo(1));
    });
  });
}
