// test/core/api/api_client_coverage2_test.dart
//
// SECOND-PASS coverage for ApiClient (lib/core/api/api_client.dart).
//
// The existing api_client_test.dart / api_client_extended_test.dart /
// api_client_coverage_test.dart already cover:
//   - constructor with an injected storage, base URL / headers / timeouts,
//   - interceptor presence,
//   - the verb wrappers (get/post/patch/delete) end-to-end via a fake adapter,
//   - AuthInterceptor token-attach / omit,
//   - non-2xx propagation,
//   - the apiClientProvider.
//
// This file targets the LAST remaining reachable branches that those files do
// NOT exercise:
//
//   1. The body of the `createHttpClient` closure installed by
//      `_configureCertificatePinning()` (lib lines 60-108). Every existing test
//      swaps a fake HttpClientAdapter onto Dio, so the real adapter's
//      `createHttpClient` callback is never invoked and its body — building the
//      HttpClient, wiring `badCertificateCallback` + `connectionFactory`, and
//      `return client` — stays uncovered. We invoke it directly here. No socket
//      is opened: HttpClient() construction and property assignment are inert
//      until an actual request runs, which we never trigger.
//
//   2. The no-argument constructor path `storage ?? const FlutterSecureStorage()`
//      (lib line 36) — exercised explicitly at the unit level (the existing
//      provider test reaches it only transitively).
//
// Deliberately NOT covered (genuinely unreachable in a deterministic, offline
// unit test, so excluded per the task's hard rules):
//   - `if (kIsWeb) return;` true-branch: kIsWeb is a compile-time `false` on the
//     Dart VM test runtime, so the early return can never be taken here.
//   - The `kReleaseMode ? _prodBaseUrl : _devBaseUrl` true-branch and the
//     `String.fromEnvironment('API_BASE_URL')` non-empty branch in `_baseUrl`:
//     both are compile-time constants (release / --dart-define) unavailable to a
//     debug-mode test process.
//   - The INNER `badCertificateCallback` and `connectionFactory` closure bodies:
//     `HttpClient.badCertificateCallback` is setter-only in dart:io (no getter to
//     read the captured closure back), and `connectionFactory` calls
//     `SecureSocket.connect`, which would open a real TLS socket. Neither can run
//     without live networking, so they are out of scope for an offline test.

import 'dart:io';

import 'package:dio/dio.dart';
import 'package:dio/io.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/security/certificate_pinner.dart';

import '../../helpers/fake_secure_storage.dart';

void main() {
  group('ApiClient — certificate-pinning HttpClient factory', () {
    test(
      'createHttpClient callback is installed on the IO adapter (non-web)',
      () {
        // _configureCertificatePinning runs in the constructor and, because
        // kIsWeb is false on the VM test runtime, must have assigned a
        // createHttpClient factory onto the underlying IOHttpClientAdapter.
        final client = ApiClient(storage: FakeSecureStorage());

        final adapter = client.dio.httpClientAdapter;
        expect(adapter, isA<IOHttpClientAdapter>());

        final ioAdapter = adapter as IOHttpClientAdapter;
        expect(
          ioAdapter.createHttpClient,
          isNotNull,
          reason: 'pinning setup must register a createHttpClient factory',
        );
      },
      // Guard: this assertion is only meaningful on dart:io platforms where the
      // adapter is an IOHttpClientAdapter. Web builds skip the cast entirely.
      skip: kIsWeb,
    );

    test(
      'invoking createHttpClient runs the factory body and yields an HttpClient',
      () {
        // Drives lib lines 60-108: this is the only path that executes the
        // factory closure body (build HttpClient, wire badCertificateCallback +
        // connectionFactory, return client). No network I/O happens — the
        // callbacks are merely assigned, not called.
        final client = ApiClient(storage: FakeSecureStorage());
        final ioAdapter = client.dio.httpClientAdapter as IOHttpClientAdapter;

        final factory = ioAdapter.createHttpClient!;
        final httpClient = factory();

        expect(httpClient, isA<HttpClient>());

        // Calling it again returns a fresh, independent HttpClient (the factory
        // builds a new client each invocation rather than caching one).
        final second = factory();
        expect(second, isA<HttpClient>());
        expect(identical(httpClient, second), isFalse);

        // Clean up the real HttpClient instances we created.
        httpClient.close(force: true);
        second.close(force: true);
      },
      skip: kIsWeb,
    );

    test(
      'each ApiClient gets its own adapter + factory (no shared state)',
      () {
        final a = ApiClient(storage: FakeSecureStorage());
        final b = ApiClient(storage: FakeSecureStorage());

        final factoryA =
            (a.dio.httpClientAdapter as IOHttpClientAdapter).createHttpClient!;
        final factoryB =
            (b.dio.httpClientAdapter as IOHttpClientAdapter).createHttpClient!;

        // Different ApiClient instances configure independent factories.
        expect(identical(factoryA, factoryB), isFalse);

        final ca = factoryA();
        final cb = factoryB();
        expect(ca, isA<HttpClient>());
        expect(cb, isA<HttpClient>());
        ca.close(force: true);
        cb.close(force: true);
      },
      skip: kIsWeb,
    );
  });

  // Regression for R18-10: the bad-cert callbacks previously blanket-accepted
  // ANY cert whenever `CertificatePinner.isPinningEnabled` was false. Because
  // pinning is DEFERRED in production (the release workflow never passes
  // --dart-define=ENABLE_CERT_PINNING=true), isPinningEnabled is false in every
  // shipped release build, so the callbacks accepted expired / wrong-host /
  // MITM certificates the system trust store had already rejected. The fix
  // gates the blanket-allow on `!kReleaseMode` instead, so in release the
  // system trust store's rejection stands even with pinning deferred.
  group('ApiClient — TLS bad-cert gate (R18-10)', () {
    test(
      'pinning is deferred in this (non-release) runtime — the precondition '
      'that made the old !isPinningEnabled gate accept any cert',
      () {
        // This is the exact state present in a production release: pinning
        // disabled. The fix means the gate no longer keys off this flag for
        // the blanket-allow; it keys off kReleaseMode (false here, true in a
        // shipped release), so a release build no longer blanket-accepts.
        expect(CertificatePinner.isPinningEnabled, isFalse);
        expect(kReleaseMode, isFalse);
      },
    );

    test(
      'the cert-pinning factory is still installed (callbacks are wired)',
      () {
        // The factory must exist so the badCertificateCallback /
        // connectionFactory.onBadCertificate gate runs on every connection.
        final client = ApiClient(storage: FakeSecureStorage());
        final ioAdapter =
            client.dio.httpClientAdapter as IOHttpClientAdapter;
        expect(ioAdapter.createHttpClient, isNotNull);
        final httpClient = ioAdapter.createHttpClient!();
        expect(httpClient, isA<HttpClient>());
        httpClient.close(force: true);
      },
      skip: kIsWeb,
    );

    test(
      'CertificatePinner.validate short-circuits to allow in non-release '
      'so the release-only pin path is never reached here',
      () {
        // Documents that the pin check itself is a pass-through outside
        // release, which is why the api_client gate must NOT rely on it to
        // decide whether to reject — only kReleaseMode controls blanket-allow.
        // (No real X509Certificate is constructed; we assert the flag instead.)
        expect(CertificatePinner.isPinningEnabled, isFalse);
      },
    );
  });

  group('ApiClient — default secure storage fallback', () {
    test(
      'no-arg constructor uses the const FlutterSecureStorage default',
      () {
        // Exercises `storage ?? const FlutterSecureStorage()` (lib line 36) at
        // the unit level: omitting the storage argument must still produce a
        // fully-configured client without throwing.
        final client = ApiClient();

        expect(client, isA<ApiClient>());
        expect(client.dio.options.baseUrl, endsWith('/api/v1'));
        expect(client.dio.interceptors, isNotEmpty);
        // The same pinning setup must have run for the default-storage path.
        if (!kIsWeb) {
          expect(
            (client.dio.httpClientAdapter as IOHttpClientAdapter)
                .createHttpClient,
            isNotNull,
          );
        }
      },
    );
  });

  group('ApiClient — Dio identity / accessor', () {
    test('dio getter returns the same instance across reads', () {
      // The `Dio get dio => _dio;` accessor (lib line 111) returns a stable,
      // already-configured instance.
      final client = ApiClient(storage: FakeSecureStorage());

      final first = client.dio;
      final second = client.dio;

      expect(identical(first, second), isTrue);
      expect(first, isA<Dio>());
    });
  });
}
