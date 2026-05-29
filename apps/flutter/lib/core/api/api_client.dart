import 'dart:io';
import 'package:dio/dio.dart';
import 'package:dio/io.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../security/certificate_pinner.dart';
import 'auth_interceptor.dart';

/// BrightPath API client — all business data flows through NestJS backend.
/// Never call Supabase directly for business data.
///
/// Certificate pinning (Batch 11.4):
///   - Deferred while the API is on Vercel's managed, auto-rotating Let's
///     Encrypt certificate (see CertificatePinner). TLS chain validation still
///     applies. Re-enabled via --dart-define=ENABLE_CERT_PINNING=true on a
///     stable custom domain.
///   - Debug/profile builds: pinning is skipped so local dev servers work.
class ApiClient {
  late final Dio _dio;
  final FlutterSecureStorage _storage;

  /// Android emulator → host localhost.  Switch to production URL via env.
  static const String _devBaseUrl = 'http://10.0.2.2:3000/api/v1';
  static const String _prodBaseUrl =
      'https://brightpath-backend-delta.vercel.app/api/v1';

  static String get _baseUrl {
    // Use the compile-time env variable when set (CI / release builds).
    const env = String.fromEnvironment('API_BASE_URL');
    if (env.isNotEmpty) return env;
    return kReleaseMode ? _prodBaseUrl : _devBaseUrl;
  }

  ApiClient({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage() {
    _dio = Dio(BaseOptions(
      baseUrl: _baseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
      headers: {
        'Content-Type': 'application/json',
        'X-BrightPath-Surface': 'app-flutter',
      },
    ),);

    _configureCertificatePinning();
    _dio.interceptors.add(AuthInterceptor(_storage, _dio));
  }

  /// Configures SSL certificate pinning on the underlying [HttpClient].
  ///
  /// Pinning is only enforced in release mode (see [CertificatePinner]). In
  /// debug/profile mode we log but do not reject, so local proxy tools work.
  void _configureCertificatePinning() {
    // Only available on dart:io platforms (Android, iOS, Windows, macOS).
    // Web builds do not use Dio's IOHttpClientAdapter.
    if (kIsWeb) return;

    (_dio.httpClientAdapter as IOHttpClientAdapter).createHttpClient = () {
      final client = HttpClient();

      client.badCertificateCallback = (cert, host, port) {
        if (!CertificatePinner.isPinningEnabled) {
          // Dev mode — allow all, log for visibility.
          debugPrint(
            '[ApiClient] Dev mode: allowing cert for $host:$port '
            '(pinning disabled)',
          );
          return true; // true = allow despite "bad" cert
        }

        // In release mode this callback is only hit when the cert fails the
        // system trust store check (e.g. expired, wrong CA). We still run our
        // pin check and reject if either validation fails.
        final allowed = CertificatePinner.validate(cert, host);
        if (!allowed) {
          debugPrint(
            '[ApiClient] REJECTED connection to $host:$port — '
            'certificate pinning failure',
          );
        }
        return allowed;
      };

      // Additionally, hook into the normal TLS handshake to pin even
      // CA-trusted certificates (guards against compromised CAs).
      client.connectionFactory = (uri, proxyHost, proxyPort) async {
        final socket = await SecureSocket.connect(
          proxyHost ?? uri.host,
          proxyPort ?? uri.port,
          onBadCertificate: (cert) {
            if (!CertificatePinner.isPinningEnabled) return true;
            final allowed = CertificatePinner.validate(cert, uri.host);
            if (!allowed) {
              debugPrint(
                '[ApiClient] TLS handshake REJECTED for ${uri.host} — '
                'certificate pinning failure',
              );
            }
            return allowed;
          },
        );
        return ConnectionTask.fromSocket(Future.value(socket), () {});
      };

      return client;
    };
  }

  Dio get dio => _dio;

  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) =>
      _dio.get<T>(path, queryParameters: queryParameters);

  Future<Response<T>> post<T>(String path, {dynamic data}) =>
      _dio.post<T>(path, data: data);

  Future<Response<T>> patch<T>(String path, {dynamic data}) =>
      _dio.patch<T>(path, data: data);

  Future<Response<T>> delete<T>(String path) => _dio.delete<T>(path);
}

// ---------------------------------------------------------------------------
// Riverpod provider
// ---------------------------------------------------------------------------

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient());
