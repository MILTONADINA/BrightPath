import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../api/api_endpoint.dart';
import 'app_secure_storage.dart';
import 'native_logout_port.dart';
import 'revocation_tombstone.dart';

/// ADR-012 7.1: isolated transport, never the authenticated API client's Dio.
/// Admission and bind invocation remain the approved profile's responsibility.
class HttpNativeLogoutPort implements NativeLogoutPort {
  HttpNativeLogoutPort({
    required this.baseUrl,
    required this.accessToken,
    this.adapterFactory,
    this.generation,
    this.onBound,
    FlutterSecureStorage? storage,
  }) : storage = resolveCustodyAdapter(storage);

  final String baseUrl;

  /// ADR-012 section 2: the capability entry uses the one custody adapter, so
  /// the logout coordinator's delete and the deferred flush see it.
  final FlutterSecureStorage storage;
  final Future<String?> Function() accessToken;
  final HttpClientAdapter Function()? adapterFactory;

  /// ADR-012 F12: the device session generation the server scopes the
  /// offline capture lease to. Not a credential.
  final Future<String?> Function()? generation;

  /// Receives the bind response once the capability is persisted: the
  /// capture-lease observer. Its refusal or failure never fails the bind.
  final Future<Object?> Function(Map<String, dynamic> bindData)? onBound;

  /// Bind's backend id is not the provider JWT's session_id. Keep the pair in
  /// the existing per-provider-session secure entry so purge/deferred retry use
  /// exactly the same entry, even after all provider credentials are gone.
  @override
  Future<bool> bindCurrentSession() async {
    try {
      final token = await accessToken();
      final providerId = providerSessionIdOf(token);
      if (token == null || providerId == null) return false;
      final gen = await generation?.call();
      final data = await _post(
        'bind',
        {'protocolVersion': 1, if (gen != null) 'generation': gen},
        token,
      );
      final id = data?['sessionId'];
      final capability = data?['revocationCapability'];
      if (id is! String ||
          !_uuid.hasMatch(id) ||
          capability is! String ||
          capability.isEmpty) {
        return false;
      }
      final value = jsonEncode({'sessionId': id, 'capability': capability});
      final key = revocationCapabilityKey(providerId);
      await storage.write(key: key, value: value);
      if (await storage.read(key: key) != value) return false;
      final observe = onBound;
      if (observe != null && data != null) {
        try {
          await observe(data);
        } on Object {
          // A refused lease leaves capture refused; the binding stays valid.
        }
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<RevocationAck> logoutCurrentSession() async {
    try {
      final token = await accessToken();
      final providerId = providerSessionIdOf(token);
      if (token == null || providerId == null) {
        return RevocationAck.indeterminate;
      }
      final value =
          await storage.read(key: revocationCapabilityKey(providerId));
      final binding = _binding(value);
      if (binding == null) return RevocationAck.indeterminate;
      return _ack(
        await _post('logout', {'sessionId': binding['sessionId']}, token),
      );
    } catch (_) {
      return RevocationAck.indeterminate;
    }
  }

  @override
  Future<RevocationAck> revokeWithCapability(String capability) async {
    try {
      final binding = _binding(capability);
      if (binding == null) return RevocationAck.indeterminate;
      // No token lookup, shared interceptors, cookie jar, or redirect following.
      return _ack(await _post('revoke', binding, null));
    } catch (_) {
      return RevocationAck.indeterminate;
    }
  }

  static final _uuid = RegExp(
    r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
  );

  static Map<String, dynamic>? _binding(String? value) {
    if (value == null) return null;
    final decoded = jsonDecode(value);
    if (decoded is! Map<String, dynamic>) return null;
    final id = decoded['sessionId'];
    final capability = decoded['capability'];
    if (id is! String ||
        !_uuid.hasMatch(id) ||
        capability is! String ||
        capability.isEmpty) {
      return null;
    }
    return {'sessionId': id, 'capability': capability};
  }

  static RevocationAck _ack(Map<String, dynamic>? data) =>
      data?['status'] == 'REVOKED' && data?['providerRevocation'] == 'REVOKED'
          ? RevocationAck.acknowledged
          : RevocationAck.indeterminate;

  Future<Map<String, dynamic>?> _post(
    String action,
    Map<String, dynamic> body,
    String? token,
  ) async {
    // One transport contract: the same validator that gates app startup, not
    // a second copy that can drift and accept whitespace in the host.
    final String endpoint;
    try {
      endpoint = requireTrustedHttpsEndpoint(baseUrl);
    } on StateError {
      return null;
    }
    final dio = Dio(
      BaseOptions(
        baseUrl: endpoint,
        connectTimeout: const Duration(seconds: 10),
        sendTimeout: const Duration(seconds: 10),
        receiveTimeout: const Duration(seconds: 10),
        followRedirects: false,
        headers: {
          'Content-Type': 'application/json',
          if (token != null) 'Authorization': 'Bearer $token',
        },
      ),
    );
    if (adapterFactory != null) dio.httpClientAdapter = adapterFactory!();
    try {
      final reply = await dio.post<dynamic>(
        '/auth/native/session/$action',
        data: body,
      );
      if (reply.statusCode != 200) return null;
      final envelope = reply.data;
      if (envelope is! Map<String, dynamic>) return null;
      if (envelope.containsKey('success') && envelope['success'] != true) {
        return null;
      }
      // NestJS wraps projected responses in the canonical success envelope.
      final data = envelope['success'] == true ? envelope['data'] : envelope;
      return data is Map<String, dynamic> ? data : null;
    } finally {
      dio.close(force: true);
    }
  }
}
