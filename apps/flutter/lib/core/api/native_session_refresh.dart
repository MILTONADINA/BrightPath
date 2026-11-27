import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../auth/native_session_generation.dart';
import '../auth/refresh_only_session.dart';
import '../auth/secure_supabase_local_storage.dart'
    show NativeSessionEntryWriter;
import '../auth/supabase_build_config.dart';

/// Deliberately carries no provider response, credential, or platform exception.
class SessionRefreshUnavailable implements Exception {
  const SessionRefreshUnavailable();

  @override
  String toString() => 'Session refresh unavailable';
}

GoTrueClient? initializedNativeAuth() {
  try {
    final provider = Supabase.instance;
    return provider.isInitialized ? provider.client.auth : null;
  } on AssertionError {
    // Supabase.instance asserts before initialization in debug/profile builds.
    return null;
  }
}

/// Stateless refresh worker used ONLY by the native session authority
/// (FR-022). It reads and writes nothing but the single secure adapter entry
/// ([persistSessionKey]) and returns the new access token to the authority,
/// which keeps it in memory (FR-023). There is no second token store.
///
///  * Foreground (SDK initialized): the SDK rotates the session and persists it
///    through `SecureSupabaseLocalStorage`, which stores the refresh-only form.
///  * Background isolate (no SDK): the refresh token is read from the adapter's
///    representation; the rotated session is written back refresh-only.
class NativeSessionRefresh {
  NativeSessionRefresh(
    this.storage, {
    String? persistSessionKey,
    GoTrueClient? Function()? authClient,
    Dio? transport,
  }) : persistSessionKey = persistSessionKey ?? nativeSessionPersistKey(),
       _authClient = authClient ?? initializedNativeAuth,
       _writer = NativeSessionEntryWriter(
         storage,
         persistSessionKey ?? nativeSessionPersistKey(),
       ),
       _transport =
           transport ??
           Dio(
             BaseOptions(
               connectTimeout: const Duration(seconds: 15),
               sendTimeout: const Duration(seconds: 15),
               receiveTimeout: const Duration(seconds: 15),
             ),
           );

  final FlutterSecureStorage storage;
  final String persistSessionKey;
  final GoTrueClient? Function() _authClient;
  final Dio _transport;

  /// ADR-012 4.2: every write goes through the one compare-and-swap writer,
  /// under the generation read at the start of this refresh. A refresh keeps
  /// that generation; a moved generation (logout, new sign-in) wins.
  final NativeSessionEntryWriter _writer;

  /// New in-memory access token; null on proven terminal rejection or when no
  /// refresh credential exists. Every other failure throws
  /// [SessionRefreshUnavailable] and must never cause local sign-out.
  Future<String?> refresh() async {
    try {
      final auth = _authClient();
      return auth == null ? await _rawRefresh() : await _sdkRefresh(auth);
    } on SessionRefreshUnavailable {
      rethrow;
    } catch (_) {
      // Storage, SDK/configuration and unexpected failures are not revocation.
      throw const SessionRefreshUnavailable();
    }
  }

  Future<String?> _sdkRefresh(GoTrueClient auth) async {
    final previous = await _writer.read();
    final generation = sessionGeneration(previous);
    AuthResponse response;
    try {
      // Present the token read under the lock, never the SDK's in-memory
      // one: another engine may have rotated (and so spent) that one.
      response = await auth.refreshSession(persistedRefreshToken(previous));
    } on AuthApiException catch (error) {
      if (_terminal(int.tryParse(error.statusCode ?? ''), error.code) &&
          auth.currentSession == null) {
        return null;
      }
      throw const SessionRefreshUnavailable();
    }
    final session = response.session;
    if (session == null ||
        isUnusableAccessToken(session.accessToken) ||
        auth.currentSession?.accessToken != session.accessToken ||
        auth.currentSession?.user.id != session.user.id) {
      throw const SessionRefreshUnavailable();
    }
    // Persist and read back inside the caller's lock. The SDK's own (unawaited)
    // tokenRefreshed persist that lands later is then a no-op.
    if (persistedRefreshToken(await _writer.read()) != session.refreshToken) {
      final value = withSessionGeneration(
        toRefreshOnlyRepresentation(jsonEncode(session.toJson())),
        generation,
      );
      if (!await _writer.compareAndSwap(
            generation,
            value,
            expectedRefreshToken: persistedRefreshToken(previous),
          )) {
        throw const SessionRefreshUnavailable();
      }
    }
    return session.accessToken;
  }

  Future<String?> _rawRefresh() async {
    final previous = await storage.read(key: persistSessionKey);
    final refresh = persistedRefreshToken(previous);
    if (refresh == null) return null;
    validateSupabaseBuildConfig(
      url: supabaseBuildUrl,
      publishableKey: supabaseBuildPublishableKey,
    );
    Response<dynamic> response;
    try {
      response = await _transport.post<dynamic>(
        '$supabaseBuildUrl/auth/v1/token?grant_type=refresh_token',
        data: {'refresh_token': refresh},
        options: Options(
          headers: {
            'apikey': supabaseBuildPublishableKey,
            'Content-Type': 'application/json',
          },
        ),
      );
    } on DioException catch (error) {
      final body = error.response?.data;
      final code = body is Map ? body['code'] ?? body['error_code'] : null;
      if (_terminal(error.response?.statusCode, code) &&
          await _unchanged(refresh)) {
        return null;
      }
      throw const SessionRefreshUnavailable();
    }
    final data = response.data;
    if (response.statusCode != 200 ||
        data is! Map ||
        !await _unchanged(refresh)) {
      throw const SessionRefreshUnavailable();
    }
    final access = data['access_token'];
    final rotated = data['refresh_token'];
    if (access is! String ||
        isUnusableAccessToken(access) ||
        rotated is! String ||
        rotated.isEmpty) {
      throw const SessionRefreshUnavailable();
    }
    final representation = mergeRefreshedSession(
      previous,
      Map<String, dynamic>.from(data),
    );
    if (!await _writer.compareAndSwap(
          sessionGeneration(previous),
          representation,
          expectedRefreshToken: refresh,
        ) ||
        persistedRefreshToken(await _writer.read()) != rotated) {
      throw const SessionRefreshUnavailable();
    }
    return access;
  }

  /// Another engine may have rotated the shared adapter entry meanwhile.
  Future<bool> _unchanged(String refresh) async =>
      persistedRefreshToken(await storage.read(key: persistSessionKey)) ==
      refresh;
}

bool _terminal(int? status, Object? code) =>
    const {400, 401, 403}.contains(status) &&
    const {
      'refresh_token_not_found',
      'session_not_found',
      'session_expired',
      'user_banned',
    }.contains(code);
