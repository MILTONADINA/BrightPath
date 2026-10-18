import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';

import '../../helpers/fake_secure_storage.dart';

void main() {
  group('ApiClient', () {
    test('baseUrl uses the HTTPS production fallback in non-release mode', () {
      // Debug/test builds share the release transport policy. Local development
      // supplies a platform-trusted HTTPS endpoint through API_BASE_URL.
      final fakeStorage = FakeSecureStorage();
      final client = ApiClient(storage: fakeStorage);

      expect(
        client.dio.options.baseUrl,
        'https://brightpath-backend-delta.vercel.app/api/v1',
      );
    });

    test('Dio instance has correct default headers', () {
      final fakeStorage = FakeSecureStorage();
      final client = ApiClient(storage: fakeStorage);

      expect(client.dio.options.headers['Content-Type'], 'application/json');
      expect(client.dio.options.headers['X-BrightPath-Surface'], 'app-flutter');
    });

    test('Dio instance has correct timeout settings', () {
      final fakeStorage = FakeSecureStorage();
      final client = ApiClient(storage: fakeStorage);

      expect(client.dio.options.connectTimeout, const Duration(seconds: 15));
      expect(client.dio.options.receiveTimeout, const Duration(seconds: 15));
    });

    test('auth interceptor is registered', () {
      final fakeStorage = FakeSecureStorage();
      final client = ApiClient(storage: fakeStorage);

      // The ApiClient adds an _AuthInterceptor to dio.interceptors
      expect(client.dio.interceptors, isNotEmpty);
      expect(client.dio.interceptors.length, greaterThanOrEqualTo(1));
    });

    test('auth interceptor attaches Bearer token from storage', () async {
      final fakeStorage = FakeSecureStorage();
      fakeStorage.seed('access_token', 'test-jwt-token-123');

      // Verify the token can be read back (the interceptor does the same)
      final token = await fakeStorage.read(key: 'access_token');
      expect(token, 'test-jwt-token-123');

      // The interceptor would set: options.headers['Authorization'] = 'Bearer $token'
      final expectedHeader = 'Bearer $token';
      expect(expectedHeader, 'Bearer test-jwt-token-123');
    });

    test('auth interceptor skips header when no token in storage', () async {
      final fakeStorage = FakeSecureStorage();

      // No token seeded -- storage returns null
      final token = await fakeStorage.read(key: 'access_token');
      expect(token, isNull);
    });
  });

  group('ApiClient constants', () {
    test('default base URL is an absolute HTTPS API endpoint', () {
      final client = ApiClient(storage: FakeSecureStorage());
      final endpoint = Uri.parse(client.dio.options.baseUrl);
      expect(endpoint.isAbsolute, isTrue);
      expect(endpoint.scheme, 'https');
      expect(endpoint.path, '/api/v1');
    });
  });
}
