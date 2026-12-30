// Shared fakes for the ADR-012 7.1 native session wiring tests. Not a test
// file itself. Everything here stands in for the network or the platform;
// the authority, interceptor, port and logout coordinator under test are real.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/generated_native_session_port.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_binding.dart';
import 'package:brightpath/core/auth/native_session_lock.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

const apiBase = 'https://api.example.test/api/v1';
const apiHost = 'api.example.test';
const providerId = '11111111-2222-3333-4444-555555555555';
const backendId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const capability = 'global.aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.'
    'bbbbbbbb-cccc-dddd-eeee-ffffffffffff.'
    'cccccccc-dddd-eeee-ffff-000000000000.'
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
final binding = jsonEncode({'sessionId': backendId, 'capability': capability});

/// The generation of the session entry [Rig.signedIn] writes. A successful
/// bind records it beside the capability (the bind record, draft A2).
const entryGeneration = 'gen-signed-in';

/// What a successful bind of the [Rig.signedIn] session stores: the binding
/// plus the generation it was issued for.
final boundRecord = jsonEncode({
  'sessionId': backendId,
  'capability': capability,
  'generation': entryGeneration,
});

String _part(Object o) =>
    base64Url.encode(utf8.encode(jsonEncode(o))).replaceAll('=', '');

/// A provider access token whose only meaningful claim is its session id.
final accessToken =
    '${_part({'alg': 'none'})}.${_part({'session_id': providerId, 'sub': 'u1'})}.sig';

const _user = User(
  id: 'u1',
  appMetadata: {},
  userMetadata: {},
  aud: 'authenticated',
  createdAt: '2026-11-28T00:00:00Z',
);

Session liveSession() =>
    Session(accessToken: accessToken, tokenType: 'bearer', user: _user);

Map<String, Object?> bindReply() => {
      'success': true,
      'data': {
        'sessionId': backendId,
        'revocationCapability': capability,
        'captureLease': {
          'leaseId': '99999999-8888-7777-6666-555555555555',
          'state': 'unavailable',
          'principalId': '44444444-3333-2222-1111-000000000000',
          'tenantId': null,
          'schoolId': null,
          'generation': null,
          'issuedAt': '2026-11-28T10:00:00.000Z',
          'expiresAt': null,
        },
      },
    };

Map<String, Object?> revokedReply({String provider = 'REVOKED'}) => {
      'success': true,
      'data': {'status': 'REVOKED', 'providerRevocation': provider},
    };

/// What the server does with the next request.
enum Answer { ok, unauthorized, serverError, timeout, dropped }

/// Records every request that reached the transport, and what the device
/// held at that instant.
class RecordingAdapter implements HttpClientAdapter {
  RecordingAdapter({this.onFetch});

  final requests = <RequestOptions>[];

  /// The encoded request body bytes as they left Dio, one per request.
  final bodies = <String?>[];
  final void Function(RequestOptions options)? onFetch;
  Answer answer = Answer.ok;
  Object? body = revokedReply();

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    onFetch?.call(options);
    bodies.add(
      requestStream == null
          ? null
          : utf8.decode(await requestStream.expand((c) => c).toList()),
    );
    switch (answer) {
      case Answer.timeout:
        throw DioException.connectionTimeout(
          timeout: const Duration(seconds: 10),
          requestOptions: options,
        );
      case Answer.dropped:
        throw const SocketException('Connection reset by peer');
      case Answer.unauthorized:
        return _json({'success': false, 'error': 'denied'}, 401);
      case Answer.serverError:
        return _json({'success': false, 'error': 'down'}, 500);
      case Answer.ok:
        return _json(body, 200);
    }
  }

  ResponseBody _json(Object? value, int status) => ResponseBody.fromString(
        jsonEncode(value),
        status,
        headers: {
          Headers.contentTypeHeader: ['application/json'],
        },
      );

  @override
  void close({bool force = false}) {}
}

bool carriesToken(RequestOptions r, String token) =>
    r.headers.values.any((v) => '$v'.contains(token)) ||
    '${r.data}'.contains(token) ||
    r.uri.toString().contains(token);

bool hasCredentialHeader(RequestOptions r) => r.headers.keys
    .map((k) => k.toLowerCase())
    .any((k) => k == 'authorization' || k == 'cookie');

/// Counts provider refresh calls; answers "no usable credential".
class CountingRefresh extends NativeSessionRefresh {
  CountingRefresh(super.storage);
  int calls = 0;

  @override
  Future<String?> refresh() async {
    calls++;
    return null;
  }
}

/// The real authority over the shared custody adapter, installed as the
/// per-storage instance so the real purge clears this one.
class Rig {
  Rig._(this.keychain, this.authority, this.refresher, this.api, this.dio);

  final Map<String, String> keychain;
  final NativeSessionAuthority authority;
  final CountingRefresh refresher;
  final RecordingAdapter api;
  final Dio dio;
  bool online = true;

  static Rig create({
    NativeCustodyActivation activation =
        NativeCustodyActivation.enabledForTesting,
    required Directory lockDir,
  }) {
    final keychain = <String, String>{};
    FlutterSecureStorage.setMockInitialValues(keychain);
    final refresher = CountingRefresh(appSecureStorage);
    final authority = NativeSessionAuthority(
      appSecureStorage,
      activation: activation,
      refresher: refresher,
      authClient: () => null,
      lock: NativeSessionLock(lockPath: '${lockDir.path}/session.lock'),
    );
    NativeSessionAuthority.installForTesting(appSecureStorage, authority);
    late Rig rig;
    final api = RecordingAdapter(onFetch: (o) => rig.atSend.add(rig.held));
    // The app's one authenticated NestJS transport: Dio + real interceptor.
    final dio = Dio(BaseOptions(baseUrl: apiBase))..httpClientAdapter = api;
    dio.interceptors.add(
      AuthInterceptor(appSecureStorage, dio, authority: authority),
    );
    return rig = Rig._(keychain, authority, refresher, api, dio);
  }

  /// Whether the at-rest session entry existed when each request was sent.
  final atSend = <bool>[];
  bool get held => keychain.containsKey(authority.persistSessionKey);

  void signedIn() {
    keychain[authority.persistSessionKey] =
        '{"refresh_token":"rt-secret","bp_generation":"$entryGeneration"}';
    authority.adoptSession(liveSession());
  }

  GeneratedNativeSessionPort port({
    RecordingAdapter? capabilityAdapter,
    String capabilityBase = apiBase,
    Future<String?> Function()? generation,
    Future<Object?> Function(Map<String, dynamic>)? onBound,
  }) =>
      GeneratedNativeSessionPort(
        authenticated: dio,
        authority: authority,
        isOnline: () => online,
        generation: generation,
        onBound: onBound,
        capabilityTransport: () => capabilityOnlyTransport(
          baseUrl: capabilityBase,
          adapter: capabilityAdapter ?? api,
        ),
      );

  /// Nothing of the session is left: no entry at rest, no credential in the
  /// authority, nothing in the identity namespace.
  Future<bool> holdsNoCredential() async =>
      !keychain.keys.any((k) => k.startsWith('sb-')) &&
      !keychain.keys.any((k) => k.startsWith('auth_identity_')) &&
      await authority.accessTokenForTransport() == null;

  Future<String?> providerSessionId() => authority.currentProviderSessionId();
}
