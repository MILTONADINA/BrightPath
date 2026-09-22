// Focused transport/default-storage coverage for ApiClient.
//
// The transport assertion is structural and runtime-observed: Dio keeps its
// platform IO adapter's factory unset, so application code has installed no
// certificate callback, custom socket, trust store, or pinning path. The
// repository gate separately rejects those APIs and platform exceptions.
import 'package:brightpath/core/api/api_client.dart';
import 'package:dio/dio.dart';
import 'package:dio/io.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

void main() {
  group('ApiClient uses unmodified platform transport trust', () {
    test(
      'the IO adapter has no application-supplied HttpClient factory',
      () {
        final client = ApiClient(storage: FakeSecureStorage());
        final adapter = client.dio.httpClientAdapter;

        expect(adapter, isA<IOHttpClientAdapter>());
        expect((adapter as IOHttpClientAdapter).createHttpClient, isNull);
      },
      skip: kIsWeb,
    );

    test(
      'independent clients both retain the platform adapter defaults',
      () {
        final first = ApiClient(storage: FakeSecureStorage());
        final second = ApiClient(storage: FakeSecureStorage());

        final firstAdapter = first.dio.httpClientAdapter as IOHttpClientAdapter;
        final secondAdapter =
            second.dio.httpClientAdapter as IOHttpClientAdapter;
        expect(identical(firstAdapter, secondAdapter), isFalse);
        expect(firstAdapter.createHttpClient, isNull);
        expect(secondAdapter.createHttpClient, isNull);
      },
      skip: kIsWeb,
    );

    test('the default endpoint is HTTPS in a test/debug runtime', () {
      final client = ApiClient(storage: FakeSecureStorage());
      final endpoint = Uri.parse(client.dio.options.baseUrl);

      expect(endpoint.scheme, 'https');
      expect(endpoint.host, 'brightpath-backend-delta.vercel.app');
      expect(endpoint.path, '/api/v1');
    });
  });

  group('ApiClient default secure storage fallback', () {
    test('no-arg construction keeps the same secure transport boundary', () {
      final client = ApiClient();

      expect(client, isA<ApiClient>());
      expect(Uri.parse(client.dio.options.baseUrl).scheme, 'https');
      expect(client.dio.interceptors, isNotEmpty);
      if (!kIsWeb) {
        expect(
          (client.dio.httpClientAdapter as IOHttpClientAdapter)
              .createHttpClient,
          isNull,
        );
      }
    });
  });

  group('ApiClient Dio identity', () {
    test('dio getter returns the same configured instance across reads', () {
      final client = ApiClient(storage: FakeSecureStorage());

      expect(identical(client.dio, client.dio), isTrue);
      expect(client.dio, isA<Dio>());
    });
  });
}
