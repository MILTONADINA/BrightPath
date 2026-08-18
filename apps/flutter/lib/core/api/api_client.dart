import 'dart:io';
import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:built_collection/built_collection.dart';
import 'package:dio/dio.dart';
import 'package:dio/io.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../auth/app_secure_storage.dart';
import 'auth_interceptor.dart';
import 'pinned_connection.dart';

/// BrightPath API client — all business data flows through NestJS backend.
/// Never call Supabase directly for business data.
///
/// Certificate pinning (Batch 11.4):
///   - Deferred while the API is on Vercel's managed, auto-rotating Let's
///     Encrypt certificate (see CertificatePinner). In RELEASE the system
///     trust store's TLS chain validation is authoritative: the bad-cert
///     callback below NEVER blanket-accepts in release, so a chain failure
///     (expired / wrong host / MITM) is rejected even with pinning deferred.
///     Re-enabled via --dart-define=ENABLE_CERT_PINNING=true on a stable
///     custom domain to add SPKI pinning on top of chain validation.
///   - When enabled, the pin is evaluated in `openPinnedConnection` against
///     the certificate the completed handshake used. It cannot be evaluated in
///     the bad-cert callback: dart:io invokes that callback only for
///     certificates it could not authenticate, so a CA-trusted certificate —
///     including one signed by a CA an attacker installed on the device —
///     never reaches it.
///   - Debug/profile builds only (!kReleaseMode): the callback allows any
///     cert so local dev servers / proxy tools work.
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
      : _storage = storage ?? appSecureStorage {
    _dio = Dio(
      BaseOptions(
        baseUrl: _baseUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 15),
        headers: {
          'Content-Type': 'application/json',
          'X-BrightPath-Surface': 'app-flutter',
        },
      ),
    );

    _configureCertificatePinning();
    _dio.interceptors.add(AuthInterceptor(_storage, _dio));
  }

  /// Configures SSL certificate pinning on the underlying [HttpClient].
  ///
  /// Pinning is only enforced in release mode AND when explicitly enabled (see
  /// CertificatePinner). In debug/profile mode (!kReleaseMode) we log but do
  /// not reject, so local proxy tools work. In release the bad-cert callback
  /// never blanket-accepts: a system-trust-store rejection stands even when
  /// pinning is deferred, and when pinning is enabled every connection's
  /// negotiated certificate is pin-checked after the handshake.
  void _configureCertificatePinning() {
    // Only available on dart:io platforms (Android, iOS, Windows, macOS).
    // Web builds do not use Dio's IOHttpClientAdapter.
    if (kIsWeb) return;

    (_dio.httpClientAdapter as IOHttpClientAdapter).createHttpClient = () {
      final client = HttpClient();

      // Fires ONLY for certificates the system trust store could not
      // authenticate. Allowed in dev/profile, never in release.
      client.badCertificateCallback =
          (cert, host, port) => allowUnauthenticatedCertificate(host);

      // The pin itself is enforced here, on the certificate the completed
      // handshake used — the bad-cert callback above never sees a CA-trusted
      // certificate, so it cannot catch a device-installed or compromised CA.
      client.connectionFactory = (uri, proxyHost, proxyPort) =>
          openPinnedConnection(uri, proxyHost, proxyPort);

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

  /// Executes the generated mobile contract through this client's configured
  /// Dio, preserving its auth interceptor, TLS policy, timeouts, and headers.
  Future<Response<void>> bulkUpsertGrades(List<CreateGradeDto> grades) =>
      GradesApi(_dio, standardSerializers).gradesControllerBulkUpsert(
        createGradeDto: BuiltList<CreateGradeDto>.of(grades),
      );

  Future<Response<T>> patch<T>(String path, {dynamic data}) =>
      _dio.patch<T>(path, data: data);

  Future<Response<T>> delete<T>(String path, {Object? data}) =>
      _dio.delete<T>(path, data: data);
}

// ---------------------------------------------------------------------------
// Riverpod provider
// ---------------------------------------------------------------------------

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient());
