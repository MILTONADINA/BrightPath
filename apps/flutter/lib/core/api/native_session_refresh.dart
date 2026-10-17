import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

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

/// Transitional request-refresh worker. One durable native session authority
/// must still replace the separate SDK and application token stores.
class NativeSessionRefresh {
  NativeSessionRefresh(
    this.storage, {
    GoTrueClient? Function()? authClient,
    Dio? transport,
  })  : _authClient = authClient ?? initializedNativeAuth,
        _transport = transport ??
            Dio(
              BaseOptions(
                connectTimeout: const Duration(seconds: 15),
                sendTimeout: const Duration(seconds: 15),
                receiveTimeout: const Duration(seconds: 15),
              ),
            );

  final FlutterSecureStorage storage;
  final GoTrueClient? Function() _authClient;
  final Dio _transport;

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
    AuthResponse response;
    try {
      response = await auth.refreshSession();
    } on AuthApiException catch (error) {
      if (_terminal(int.tryParse(error.statusCode ?? ''), error.code) &&
          auth.currentSession == null) {
        return null;
      }
      throw const SessionRefreshUnavailable();
    }
    final session = response.session;
    if (session == null ||
        auth.currentSession?.accessToken != session.accessToken ||
        auth.currentSession?.user.id != session.user.id) {
      throw const SessionRefreshUnavailable();
    }
    return _persist(session.accessToken, session.refreshToken);
  }

  Future<String?> _rawRefresh() async {
    final previousAccess = await storage.read(key: 'access_token');
    final refresh = await storage.read(key: 'refresh_token');
    if (refresh == null || refresh.isEmpty) return null;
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
          await _unchanged(previousAccess, refresh)) {
        return null;
      }
      throw const SessionRefreshUnavailable();
    }
    if (response.statusCode != 200 ||
        response.data is! Map ||
        !await _unchanged(previousAccess, refresh)) {
      throw const SessionRefreshUnavailable();
    }
    return _persist(
      response.data['access_token'],
      response.data['refresh_token'],
    );
  }

  Future<bool> _unchanged(String? access, String refresh) async =>
      await storage.read(key: 'access_token') == access &&
      await storage.read(key: 'refresh_token') == refresh;

  Future<String> _persist(dynamic access, dynamic refresh) async {
    if (access is! String ||
        access.isEmpty ||
        refresh is! String ||
        refresh.isEmpty) {
      throw const SessionRefreshUnavailable();
    }
    await storage.write(key: 'refresh_token', value: refresh);
    await storage.write(key: 'access_token', value: access);
    return access;
  }
}

bool _terminal(int? status, Object? code) =>
    const {400, 401, 403}.contains(status) &&
    const {
      'refresh_token_not_found',
      'session_not_found',
      'session_expired',
      'user_banned',
    }.contains(code);
