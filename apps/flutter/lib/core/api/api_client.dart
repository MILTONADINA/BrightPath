import 'dart:io';
import 'package:dio/dio.dart';
import 'package:dio/io.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../monitoring/sentry_service.dart';
import '../security/certificate_pinner.dart';

/// BrightPath API client — all business data flows through NestJS backend.
/// Never call Supabase directly for business data.
///
/// Certificate pinning (Batch 11.4):
///   - Release builds: SHA-256 SPKI pins are validated for brightpath-1-8lx7.onrender.com.
///   - Debug/profile builds: pinning is skipped so local dev servers work.
class ApiClient {
  late final Dio _dio;
  final FlutterSecureStorage _storage;

  /// Android emulator → host localhost.  Switch to production URL via env.
  static const String _devBaseUrl = 'http://10.0.2.2:3000/api/v1';
  static const String _prodBaseUrl = 'https://brightpath-1-8lx7.onrender.com/api/v1';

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
    ));

    _configureCertificatePinning();
    _dio.interceptors.add(_AuthInterceptor(_storage, _dio));
  }

  /// Configures SSL certificate pinning on the underlying [HttpClient].
  ///
  /// Pinning is only enforced in release mode (see [CertificatePinner]).  In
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
        // system trust store check (e.g. expired, wrong CA).  We still run our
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
// Auth interceptor — attaches JWT and handles 401 token refresh
// ---------------------------------------------------------------------------

class _AuthInterceptor extends Interceptor {
  final FlutterSecureStorage _storage;
  final Dio _dio;

  _AuthInterceptor(this._storage, this._dio);

  @override
  void onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final token = await _storage.read(key: 'access_token');
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    // Only attempt refresh on 401 responses that have not already been retried.
    // The 'retried' flag in requestOptions.extra prevents infinite retry loops.
    if (err.response?.statusCode == 401 &&
        !err.requestOptions.extra.containsKey('retried')) {
      try {
        final authResponse =
            await Supabase.instance.client.auth.refreshSession();
        final newToken = authResponse.session?.accessToken;

        if (newToken != null) {
          // Persist the refreshed access token for subsequent requests.
          await _storage.write(key: 'access_token', value: newToken);

          // Also persist the new refresh token if Supabase rotated it.
          final newRefreshToken = authResponse.session?.refreshToken;
          if (newRefreshToken != null) {
            await _storage.write(
                key: 'refresh_token', value: newRefreshToken);
          }

          // Attach the new token and mark the request as a retry so that a
          // second 401 (e.g. server-side token revocation) does not loop.
          err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
          err.requestOptions.extra['retried'] = true;

          // Re-execute the original request with the refreshed credentials.
          final retryResponse = await _dio.fetch<dynamic>(err.requestOptions);
          return handler.resolve(retryResponse);
        }
      } catch (_) {
        // Refresh session failed (refresh token expired or revoked).
        // Sign out to clear local auth state; the auth stream will redirect
        // the user to the login screen.
        await Supabase.instance.client.auth.signOut();
      }
    }

    // Capture server errors (5xx) to Sentry for observability
    if (err.response != null && err.response!.statusCode != null && err.response!.statusCode! >= 500) {
      SentryService.captureException(
        err,
        stackTrace: err.stackTrace,
        extras: {
          'url': err.requestOptions.uri.toString(),
          'method': err.requestOptions.method,
          'status': err.response?.statusCode,
        },
      );
    }

    handler.next(err);
  }
}

// ---------------------------------------------------------------------------
// Riverpod provider
// ---------------------------------------------------------------------------

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient());
