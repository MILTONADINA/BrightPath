import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:built_collection/built_collection.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../auth/app_secure_storage.dart';
import '../security/transport_trust_interceptor.dart';
import 'api_endpoint.dart';
import 'auth_interceptor.dart';

/// BrightPath API client — all business data flows through NestJS backend.
/// Never call Supabase directly for business data.
///
/// Dio's unmodified platform adapter is the transport-trust boundary in every
/// build. Local and staging endpoints must therefore use HTTPS with a chain,
/// hostname and validity period accepted by the device trust store. Optional
/// pinning has no runtime activation path until a separately accepted
/// transport-trust ADR supplies rotation and recovery evidence.
///
/// [TransportTrustInterceptor] only classifies what the platform decided into
/// typed unavailable/indeterminate outcomes (feature 80 FR-015); it never
/// changes how a chain or hostname is verified.
class ApiClient {
  late final Dio _dio;
  final FlutterSecureStorage _storage;
  final TransportTrustMonitor trustMonitor;

  ApiClient({
    FlutterSecureStorage? storage,
    TransportTrustMonitor? trustMonitor,
  }) : _storage = storage ?? appSecureStorage,
       trustMonitor = trustMonitor ?? TransportTrustMonitor() {
    _dio = Dio(
      BaseOptions(
        baseUrl: configuredApiBaseUrl(),
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 15),
        // ADR-012 4.6: redirects are decided by AuthInterceptor, not dart:io.
        followRedirects: false,
        headers: {
          'Content-Type': 'application/json',
          'X-BrightPath-Surface': 'app-flutter',
        },
      ),
    );

    // First, so every failure (including auth-refresh retries that re-enter
    // this Dio) is classified before any other interceptor reacts to it.
    _dio.interceptors.add(TransportTrustInterceptor(this.trustMonitor));
    _dio.interceptors.add(AuthInterceptor(_storage, _dio));
  }

  Dio get dio => _dio;

  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) => _dio.get<T>(path, queryParameters: queryParameters);

  /// [headers] carries per-request headers such as `Idempotency-Key`.
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) =>
      _dio.post<T>(
        path,
        data: data,
        options: headers == null ? null : Options(headers: headers),
      );

  /// Executes the generated mobile contract through this client's configured
  /// Dio, preserving its auth interceptor, TLS policy, timeouts, and headers.
  Future<Response<void>> bulkUpsertGrades(List<CreateGradeDto> grades) =>
      GradesApi(_dio, standardSerializers).gradesControllerBulkUpsert(
        createGradeDto: BuiltList<CreateGradeDto>.of(grades),
      );

  /// Reads non-authoritative change hints through the generated API contract.
  Future<Response<EventsControllerList200Response>> listDurableEvents({
    String? after,
    int limit = 25,
  }) => EventsApi(
    _dio,
    standardSerializers,
  ).eventsControllerList(after: after, limit: limit);

  /// Commits one configured-session aggregate through the generated contract.
  /// Its `201` carries no receipt schema, so callers confirm the effect with
  /// [readCommittedSession] before treating it as saved.
  Future<Response<void>> commitConfiguredSession(
    String sessionId,
    CommitConfiguredSessionDto commit,
  ) =>
      AttendanceApi(_dio, standardSerializers)
          .attendanceConfiguredCommitControllerCommit(
        id: sessionId,
        commitConfiguredSessionDto: commit,
      );

  /// Reads the session's committed-effect identity through the generated
  /// contract (commit_id, intent_id, effect_id; first mark page only).
  Future<Response<AttendanceCommitReadControllerCommitted200Response>>
      readCommittedSession(String sessionId) =>
          AttendanceApi(_dio, standardSerializers)
              .attendanceCommitReadControllerCommitted(id: sessionId, limit: 1);

  Future<Response<T>> patch<T>(String path, {dynamic data}) =>
      _dio.patch<T>(path, data: data);

  Future<Response<T>> delete<T>(String path, {Object? data}) =>
      _dio.delete<T>(path, data: data);
}

// ---------------------------------------------------------------------------
// Riverpod provider
// ---------------------------------------------------------------------------

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient());
