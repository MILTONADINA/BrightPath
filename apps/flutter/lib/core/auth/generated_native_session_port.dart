import 'dart:convert';

import 'package:brightpath_mobile_api/brightpath_mobile_api.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'app_secure_storage.dart';
import 'native_logout_port.dart';
import 'native_session_authority.dart';
import 'native_session_binding.dart';
import 'native_unbound_session.dart';

/// ADR-012 4.6 and 7.1 through the generated `brightpath_mobile_api` client.
///
/// Bind and logout run on [authenticated], the app's one NestJS transport
/// (the shared `ApiClient` Dio with the real `AuthInterceptor`), which alone
/// attaches the Bearer and only for the NestJS origin. Revoke runs on a fresh
/// [capabilityTransport] with no interceptor, so it can never carry a Bearer
/// or cookie. Nothing here reads or holds the access token.
class GeneratedNativeSessionPort implements NativeLogoutPort {
  GeneratedNativeSessionPort({
    required this.authenticated,
    required this.authority,
    required this.isOnline,
    Dio Function()? capabilityTransport,
    this.generation,
    this.onBound,
    FlutterSecureStorage? storage,
  }) : capabilityTransport = capabilityTransport ?? capabilityOnlyTransport,
       storage = resolveCustodyAdapter(storage);

  final Dio authenticated;
  final Dio Function() capabilityTransport;
  final NativeSessionAuthority authority;

  /// Offline (ADR-012 7.1): send nothing; the caller purges and tombstones.
  final bool Function() isOnline;

  /// ADR-012 section 2: the one custody adapter holds the capability entry.
  final FlutterSecureStorage storage;

  /// ADR-012 F12: the generation the capture lease is scoped to.
  final Future<String?> Function()? generation;

  /// Capture-lease observer; its failure never fails the bind.
  final Future<Object?> Function(Map<String, dynamic> bindData)? onBound;

  /// A logout 401 is final: the interceptor's loop guard is preset so it
  /// neither refreshes nor re-sends; the caller purges regardless.
  static const _singleShot = <String, dynamic>{'retried': true};

  @override
  Future<bool> bindCurrentSession() async {
    String? written;
    try {
      if (!authority.activationEnabled) return false;
      final providerId = await authority.currentProviderSessionId();
      if (providerId == null) return false;
      // The bind record names the entry it binds (read on a cold start).
      final bound = (await authority.sdkBridge.storedCredential()).generation;
      if (bound == null) return false;
      final gen = await generation?.call();
      final reply = await AuthApi(authenticated, standardSerializers)
          .nativeSessionControllerBind(
            // protocolVersion goes on the wire as the JSON number 1, the
            // only value the backend's @Equals(1) accepts.
            nativeBindDto: NativeBindDto(
              (b) => b
                ..protocolVersion = NativeBindDtoProtocolVersionEnum.number1
                ..generation = gen,
            ),
          );
      final data = reply.statusCode == 200 && reply.data?.success == true
          ? reply.data?.data
          : null;
      if (data == null ||
          !_uuid.hasMatch(data.sessionId) ||
          data.revocationCapability.isEmpty) {
        return false;
      }
      final value = bindRecordValue(
        sessionId: data.sessionId,
        capability: data.revocationCapability,
        generation: bound,
      );
      final key = written = revocationCapabilityKey(providerId);
      await storage.write(key: key, value: value);
      if (await storage.read(key: key) != value) throw StateError('read-back');
      await _observe(data);
      return true;
    } catch (_) {
      // A failed bind leaves no partial capability entry behind.
      if (written != null) await storage.delete(key: written).catchError((_) {});
      return false;
    }
  }

  @override
  Future<RevocationAck> logoutCurrentSession() async {
    try {
      if (!authority.activationEnabled || !isOnline()) {
        return RevocationAck.indeterminate;
      }
      final providerId = await authority.currentProviderSessionId();
      if (providerId == null) return RevocationAck.indeterminate;
      final binding = _binding(
        await storage.read(key: revocationCapabilityKey(providerId)),
      );
      if (binding == null) return RevocationAck.indeterminate;
      final reply = await AuthApi(authenticated, standardSerializers)
          .nativeSessionControllerLogout(
            nativeLogoutDto: NativeLogoutDto(
              (b) => b..sessionId = binding.sessionId,
            ),
            extra: _singleShot,
          );
      return _ack(reply);
    } catch (_) {
      return RevocationAck.indeterminate;
    }
  }

  @override
  Future<RevocationAck> revokeWithCapability(String capability) async {
    Dio? dio;
    try {
      final binding = _binding(capability);
      if (binding == null || !isOnline()) return RevocationAck.indeterminate;
      dio = capabilityTransport();
      final reply = await AuthApi(dio, standardSerializers)
          .nativeSessionControllerRevoke(
            nativeRevocationDto: NativeRevocationDto(
              (b) => b
                ..sessionId = binding.sessionId
                ..capability = binding.capability,
            ),
          );
      return _ack(reply);
    } catch (_) {
      return RevocationAck.indeterminate;
    } finally {
      dio?.close(force: true);
    }
  }

  Future<void> _observe(NativeBindResponseDto data) async {
    final observe = onBound;
    if (observe == null) return;
    try {
      final wire = standardSerializers.serializeWith(
        NativeBindResponseDto.serializer,
        data,
      );
      if (wire is Map<String, dynamic>) await observe(wire);
    } catch (_) {
      // A refused lease leaves capture refused; the binding stays valid.
    }
  }

  static final _uuid = RegExp(
    r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
  );

  static ({String sessionId, String capability})? _binding(String? value) {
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
    return (sessionId: id, capability: capability);
  }

  /// Only a 200 success envelope with a backend cutoff AND provider
  /// revocation counts; anything else stays pending (ADR-012 7.1).
  static RevocationAck _ack(
    Response<NativeSessionControllerLogout200Response> reply,
  ) {
    final envelope = reply.data;
    return reply.statusCode == 200 &&
            envelope?.success == true &&
            envelope?.data.status ==
                NativeRevocationResponseDtoStatusEnum.REVOKED &&
            envelope?.data.providerRevocation ==
                NativeRevocationResponseDtoProviderRevocationEnum.REVOKED
        ? RevocationAck.acknowledged
        : RevocationAck.indeterminate;
  }
}
