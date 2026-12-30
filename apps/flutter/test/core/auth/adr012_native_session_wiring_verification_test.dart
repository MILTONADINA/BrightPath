// Independent verification of the ADR-012 7.1 native session wiring
// (docs/evidence/native/native-session-wiring-verification-20261128.md).
//
// Closes the cases the builder's adr012_native_session_wiring_test.dart left
// open, by behaviour: the real ApiClient composition; a NestJS redirect of
// bind/logout and revoke over the real dart:io client; a cookie offered by the
// server and a revoke retry; a logout while a real provider refresh is in
// flight; a second logout; the production port selection with the real (off)
// kill switch; and what a failed bind leaves behind (since draft amendment
// A2: nothing; the sign-in is undone). CI logic evidence only,
// not device custody evidence.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/api/api_endpoint.dart';
import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_actions.dart';
import 'package:brightpath/core/auth/auth_sign_out.dart';
import 'package:brightpath/core/auth/generated_native_session_port.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_logout.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_binding.dart';
import 'package:brightpath/core/auth/native_session_lock.dart';
import 'package:brightpath/core/auth/native_session_sdk_bridge.dart';
import 'package:brightpath/core/auth/native_unbound_session.dart';
import 'package:brightpath/core/auth/revocation_tombstone.dart';
import 'package:dio/dio.dart';
import 'package:dio/io.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'adr012_native_session_support.dart';

/// Plain-HTTP stand-in for the NestJS origin. TLS is the platform's job (F19)
/// and is out of scope here; only the redirect and header behaviour of the
/// real dart:io client is under test.
const _httpBase = 'http://api.example.test/api/v1';

/// Redirect targets that are NOT the NestJS origin (F16 cases that a
/// plain-HTTP loopback can express; the https->http downgrade needs TLS and is
/// covered at the interceptor level by adr012_bearer_host_rule_test.dart).
const _foreign = <String, String>{
  'look-alike suffix host': 'http://api.example.test.evil.test/landing',
  'subdomain of the API host': 'http://evil.api.example.test/landing',
  'parent domain': 'http://example.test/landing',
  'another port': 'http://api.example.test:8081/landing',
  'userinfo URL': 'http://api.example.test@evil.test/landing',
};

typedef _Hit = ({
  String method,
  String host,
  String path,
  String? authorization,
  String? cookie,
});

/// A loopback HTTP proxy that every request of the real dart:io client is
/// routed to, so any host name can be answered and recorded.
class _Origins {
  _Origins._(this._server);

  final HttpServer _server;
  final hits = <_Hit>[];
  String? Function(String path)? redirect;
  int redirectStatus = HttpStatus.seeOther;
  int status = HttpStatus.ok;
  Object? body = const <String, Object?>{};
  bool offerCookie = false;

  static Future<_Origins> start() async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    final origins = _Origins._(server);
    server.listen(origins._answer);
    return origins;
  }

  Future<void> _answer(HttpRequest request) async {
    await request.drain<void>();
    hits.add(
      (
        method: request.method,
        host: request.headers.value(HttpHeaders.hostHeader) ?? '',
        path: request.uri.path,
        authorization: request.headers.value(HttpHeaders.authorizationHeader),
        cookie: request.headers.value(HttpHeaders.cookieHeader),
      ),
    );
    final response = request.response;
    if (offerCookie) {
      response.headers.add(HttpHeaders.setCookieHeader, 'bp_session=x; Path=/');
    }
    final to = redirect?.call(request.uri.path);
    if (to != null) {
      response
        ..statusCode = redirectStatus
        ..headers.set(HttpHeaders.locationHeader, to);
    } else {
      response
        ..statusCode = status
        ..headers.contentType = ContentType.json
        ..write(jsonEncode(body));
    }
    await response.close();
  }

  /// The platform (dart:io) adapter Dio uses in production, proxied here.
  HttpClientAdapter adapter() => IOHttpClientAdapter(
        createHttpClient: () =>
            HttpClient()..findProxy = (_) => 'PROXY 127.0.0.1:${_server.port}',
      );

  Future<void> close() => _server.close(force: true);
}

/// Provider token endpoint that answers only when released.
class _HeldProvider implements HttpClientAdapter {
  final requests = <RequestOptions>[];
  final _release = Completer<void>();
  final sent = Completer<void>();

  void release() => _release.complete();

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    sent.complete();
    await _release.future;
    return ResponseBody.fromString(
      jsonEncode({
        'access_token': 'rotated.$accessToken',
        'refresh_token': 'rt-rotated',
        'token_type': 'bearer',
        'expires_in': 3600,
      }),
      200,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

bool _bearer(_Hit hit) => '${hit.authorization}'.contains(accessToken);

void main() {
  late Directory dir;
  late Rig rig;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    dir = await Directory.systemTemp.createTemp('adr012-verify-');
    rig = Rig.create(lockDir: dir);
  });

  tearDown(() async => dir.delete(recursive: true));

  NativeLogout coordinator(NativeLogoutPort port) => NativeLogout(
        storage: appSecureStorage,
        port: port,
        tombstones: RevocationTombstoneStore(() async => dir),
        clock: () => DateTime.utc(2026, 11, 28, 9),
      );

  Future<LogoutResult> logout(NativeLogoutPort port, {String? sessionId}) =>
      coordinator(port).run(
        userId: 'u1',
        tenantId: 't1',
        sessionId: sessionId,
        loadIntents: () async => const [],
        confirmDiscard: null,
        beforeRevocation: () async {},
        providerSignOut: () async {},
        wipeLocal: ({required bool purgeOwnerQueue}) async {},
      );

  /// The authenticated transport over the real dart:io client.
  Dio realAuthenticated(_Origins origins) {
    final dio = Dio(BaseOptions(baseUrl: _httpBase))
      ..httpClientAdapter = origins.adapter();
    dio.interceptors.add(
      AuthInterceptor(appSecureStorage, dio, authority: rig.authority),
    );
    return dio;
  }

  /// The production capability transport, over the real dart:io client. Only
  /// the base is moved to plain HTTP after construction (TLS is out of scope).
  Dio realCapability(_Origins origins) {
    final dio = capabilityOnlyTransport(
      baseUrl: apiBase,
      adapter: origins.adapter(),
    );
    dio.options.baseUrl = _httpBase;
    return dio;
  }

  group('ADR-012 4.6 bind and logout use the one authenticated transport', () {
    test(
        'through the real ApiClient composition both reach only the '
        'configured NestJS origin, with the Bearer the interceptor attaches',
        () async {
      rig.signedIn();
      final client = ApiClient(storage: appSecureStorage);
      final recording = RecordingAdapter()..body = bindReply();
      client.dio.httpClientAdapter = recording;
      final port = GeneratedNativeSessionPort(
        authenticated: client.dio,
        authority: rig.authority,
        isOnline: () => true,
      );

      expect(await port.bindCurrentSession(), isTrue);
      recording.body = revokedReply();
      expect(await port.logoutCurrentSession(), RevocationAck.acknowledged);

      final base = Uri.parse(configuredApiBaseUrl());
      expect(recording.requests, hasLength(2));
      for (final sent in recording.requests) {
        expect(sent.uri.scheme, base.scheme);
        expect(sent.uri.host, base.host);
        expect(sent.uri.port, base.port);
        expect(sent.uri.userInfo, isEmpty);
        expect(sent.headers['Authorization'], 'Bearer $accessToken');
        expect(sent.headers['X-BrightPath-Surface'], 'app-flutter');
      }
      expect(
        recording.requests.map((r) => r.uri.path),
        [
          '${base.path}/auth/native/session/bind',
          '${base.path}/auth/native/session/logout',
        ],
      );
    });

    for (final entry in _foreign.entries) {
      test(
          'a NestJS 303 on bind and on logout to the ${entry.key} reaches it '
          'without the Bearer over the real dart:io client', () async {
        rig.signedIn();
        rig.keychain[revocationCapabilityKey(providerId)] = binding;
        final origins = await _Origins.start();
        addTearDown(origins.close);
        origins.redirect =
            (path) => path.startsWith('/api/v1/auth/') ? entry.value : null;
        final port = GeneratedNativeSessionPort(
          authenticated: realAuthenticated(origins),
          authority: rig.authority,
          isOnline: () => true,
        );

        expect(await port.bindCurrentSession(), isFalse);
        expect(await port.logoutCurrentSession(), RevocationAck.indeterminate);

        final landed = Uri.parse(entry.value);
        final nest = origins.hits.where((h) => h.host == 'api.example.test');
        final away = origins.hits.where((h) => h.host != 'api.example.test');
        expect(nest.map((h) => h.path), [
          '/api/v1/auth/native/session/bind',
          '/api/v1/auth/native/session/logout',
        ]);
        expect(nest.every(_bearer), isTrue, reason: 'control: NestJS has it');
        expect(away, hasLength(2), reason: 'dart:io followed both 303s');
        for (final hit in away) {
          expect(hit.path, landed.path);
          expect(_bearer(hit), isFalse, reason: '${entry.key}: $hit');
        }
        // Nothing stored from a redirected bind; the logout is not acked.
        expect(rig.keychain[revocationCapabilityKey(providerId)], binding);
      });
    }

    test(
        'an http->https redirect on the same host is foreign: nothing the '
        'proxy sees for the target carries the Bearer', () async {
      rig.signedIn();
      final origins = await _Origins.start();
      addTearDown(origins.close);
      origins.redirect = (path) => path.startsWith('/api/v1/auth/')
          ? 'https://api.example.test/landing'
          : null;
      final port = GeneratedNativeSessionPort(
        authenticated: realAuthenticated(origins),
        authority: rig.authority,
        isOnline: () => true,
      );

      expect(await port.bindCurrentSession(), isFalse);
      final nest =
          origins.hits.where((h) => h.path.startsWith('/api/v1/auth/'));
      expect(nest.every(_bearer), isTrue, reason: 'control: NestJS has it');
      // The https target is tunnelled (CONNECT) or refused; it never carries
      // the Bearer, whatever the tunnel records.
      final away =
          origins.hits.where((h) => !h.path.startsWith('/api/v1/auth/'));
      for (final hit in away) {
        expect(_bearer(hit), isFalse, reason: 'http->https: $hit');
      }
    });

    test(
        'control: a same-origin 303 keeps the Bearer, and a 302 or 307 on the '
        'POST is not followed at all', () async {
      rig.signedIn();
      final origins = await _Origins.start();
      addTearDown(origins.close);
      origins.redirect = (path) =>
          path.startsWith('/api/v1/auth/') ? 'http://evil.test/landing' : null;
      final port = GeneratedNativeSessionPort(
        authenticated: realAuthenticated(origins),
        authority: rig.authority,
        isOnline: () => true,
      );
      for (final status in [HttpStatus.found, HttpStatus.temporaryRedirect]) {
        origins.redirectStatus = status;
        expect(await port.bindCurrentSession(), isFalse);
      }
      expect(origins.hits.map((h) => h.host).toSet(), {'api.example.test'});

      origins
        ..hits.clear()
        ..redirectStatus = HttpStatus.seeOther
        ..redirect = (path) =>
            path.startsWith('/api/v1/auth/') ? '/api/v1/landed' : null;
      await port.bindCurrentSession();
      expect(
        origins.hits.map((h) => h.path),
        ['/api/v1/auth/native/session/bind', '/api/v1/landed'],
      );
      expect(origins.hits.every(_bearer), isTrue);
    });
  });

  group('ADR-012 7.1 the capability-only revoke', () {
    for (final status in [
      HttpStatus.found,
      HttpStatus.seeOther,
      HttpStatus.temporaryRedirect,
    ]) {
      test(
          'a $status redirect is never followed and the one request carries '
          'no Bearer or cookie, while the authority holds a live credential',
          () async {
        rig.signedIn();
        final origins = await _Origins.start();
        addTearDown(origins.close);
        origins
          ..offerCookie = true
          ..redirectStatus = status
          ..redirect = (path) => path.endsWith('/revoke')
              ? '$_httpBase/auth/native/session/revoke-again'
              : null;
        final port = GeneratedNativeSessionPort(
          authenticated: realAuthenticated(origins),
          authority: rig.authority,
          isOnline: () => true,
          capabilityTransport: () => realCapability(origins),
        );

        expect(
          await port.revokeWithCapability(binding),
          RevocationAck.indeterminate,
        );
        final sent = origins.hits.single;
        expect(sent.path, '/api/v1/auth/native/session/revoke');
        expect(sent.authorization, isNull);
        expect(sent.cookie, isNull);
      });
    }

    test(
        'a retried deferred revoke (first 500, then acknowledged) is bare on '
        'every attempt, even after the server set a cookie', () async {
      rig.signedIn();
      rig.keychain[revocationCapabilityKey(providerId)] = binding;
      final tombstones = RevocationTombstoneStore(() async => dir);
      await tombstones.write(
        RevocationTombstone(
          sessionId: providerId,
          issuedAt: DateTime.utc(2026, 11, 28),
        ),
      );
      final origins = await _Origins.start();
      addTearDown(origins.close);
      origins
        ..offerCookie = true
        ..status = HttpStatus.internalServerError
        ..body = {'success': false};
      final port = GeneratedNativeSessionPort(
        authenticated: realAuthenticated(origins),
        authority: rig.authority,
        isOnline: () => true,
        capabilityTransport: () => realCapability(origins),
      );
      Future<int> flush() => flushPendingRevocations(
            storage: appSecureStorage,
            port: port,
            tombstones: tombstones,
          );

      expect(await flush(), 1, reason: 'a 500 keeps it pending');
      origins
        ..status = HttpStatus.ok
        ..body = revokedReply();
      expect(await flush(), 0);

      expect(origins.hits, hasLength(2));
      for (final hit in origins.hits) {
        expect(hit.path, '/api/v1/auth/native/session/revoke');
        expect(hit.authorization, isNull);
        expect(hit.cookie, isNull);
      }
      expect(
        rig.keychain.containsKey(revocationCapabilityKey(providerId)),
        isFalse,
      );
      expect(await tombstones.list(), isEmpty);
    });
  });

  group('ADR-012 7.1 logout order and repetition', () {
    test(
        'a logout while a real provider refresh is in flight sends one logout '
        'with the still-valid Bearer, purges, and the late refresh resurrects '
        'nothing', () async {
      final keychain = <String, String>{};
      FlutterSecureStorage.setMockInitialValues(keychain);
      final provider = _HeldProvider();
      final authority = NativeSessionAuthority(
        appSecureStorage,
        activation: NativeCustodyActivation.enabledForTesting,
        refresher: NativeSessionRefresh(
          appSecureStorage,
          authClient: () => null,
          transport: Dio()..httpClientAdapter = provider,
        ),
        authClient: () => null,
        lock: NativeSessionLock(lockPath: '${dir.path}/race.lock'),
      );
      NativeSessionAuthority.installForTesting(appSecureStorage, authority);
      keychain[authority.persistSessionKey] = '{"refresh_token":"rt-secret"}';
      authority.adoptSession(liveSession());
      final api = RecordingAdapter();
      final dio = Dio(BaseOptions(baseUrl: apiBase))..httpClientAdapter = api;
      dio.interceptors.add(
        AuthInterceptor(appSecureStorage, dio, authority: authority),
      );
      keychain[revocationCapabilityKey(providerId)] = binding;

      final refreshing = authority.refresh();
      await provider.sent.future;
      final result = await logout(
        GeneratedNativeSessionPort(
          authenticated: dio,
          authority: authority,
          isOnline: () => true,
        ),
        sessionId: providerId,
      );
      provider.release();
      await expectLater(
        refreshing,
        throwsA(isA<SessionRefreshUnavailable>()),
      );

      expect(
        api.requests.single.uri.path,
        '/api/v1/auth/native/session/logout',
      );
      expect(
        api.requests.single.headers['Authorization'],
        'Bearer $accessToken',
      );
      expect(result.status, LogoutStatus.revoked);
      expect(await authority.accessTokenForTransport(), isNull);
      expect(keychain.keys.where((k) => k.startsWith('sb-')), isEmpty);
      expect(keychain.values.any((v) => v.contains('rt-rotated')), isFalse);
      expect(provider.requests, hasLength(1));
      expect(api.requests, hasLength(1), reason: 'nothing re-sent after purge');
    });

    test(
        'if the credential is cleared between the port reading it and the '
        'interceptor attaching it, the logout goes out bare, is not retried, '
        'and the purge still completes as pending', () async {
      rig.signedIn();
      rig.keychain[revocationCapabilityKey(providerId)] = binding;
      // Stands in for a concurrent 401 hard-out on another request: it runs
      // after the port has read the provider session id and before the real
      // AuthInterceptor attaches the Bearer.
      rig.dio.interceptors.insert(
        0,
        InterceptorsWrapper(
          onRequest: (options, handler) async {
            await rig.authority.clear();
            handler.next(options);
          },
        ),
      );
      rig.api.answer = Answer.unauthorized;

      final result = await logout(rig.port(), sessionId: providerId);

      final sent = rig.api.requests.single;
      expect(sent.uri.path, '/api/v1/auth/native/session/logout');
      expect(hasCredentialHeader(sent), isFalse);
      // With no in-memory token the interceptor asks the authority to
      // refresh once on the request path (its background-isolate rule); the
      // entry is already purged, so nothing usable comes back. The 401 itself
      // triggers no refresh and no re-send (single-shot logout).
      expect(rig.refresher.calls, 1);
      expect(result.status, LogoutStatus.revocationPending);
      expect(result.tombstoneRecorded, isTrue);
      expect(rig.keychain[revocationCapabilityKey(providerId)], binding);
      expect(await rig.holdsNoCredential(), isTrue);
    });

    test('a second logout after the purge sends nothing and holds nothing',
        () async {
      rig.signedIn();
      rig.keychain[revocationCapabilityKey(providerId)] = binding;
      rig.api.answer = Answer.serverError;
      final first = await logout(rig.port(), sessionId: providerId);
      expect(first.status, LogoutStatus.revocationPending);
      expect(rig.api.requests, hasLength(1));

      rig.api.answer = Answer.ok;
      final second = await logout(rig.port());
      expect(rig.api.requests, hasLength(1), reason: 'no second send');
      expect(second.status, LogoutStatus.revocationPending);
      expect(await rig.holdsNoCredential(), isTrue);
      // The capability for the first session is untouched for its revoke.
      expect(rig.keychain[revocationCapabilityKey(providerId)], binding);
    });
  });

  group('ADR-012 4.5 production port selection', () {
    test(
        'with the real (off) kill switch nativeLogoutPortProvider yields the '
        'unbuilt port: no ceremony, bind, logout, revoke or HTTP at all',
        () async {
      expect(NativeCustodyActivation.current.enabled, isFalse);
      rig = Rig.create(
        activation: NativeCustodyActivation.current,
        lockDir: dir,
      );
      rig.signedIn();
      final client = ApiClient(storage: appSecureStorage);
      final recording = RecordingAdapter();
      client.dio.httpClientAdapter = recording;
      final container = ProviderContainer(
        overrides: [apiClientProvider.overrideWithValue(client)],
      );
      addTearDown(container.dispose);

      final port = container.read(nativeLogoutPortProvider);
      expect(port, isA<UnbuiltNativeLogoutPort>());
      var ceremonies = 0;
      await expectLater(
        gatedPrimaryAuthentication(
          NativeSessionAuthority.instance,
          () async => ceremonies++,
          sessionPort: port,
        ),
        throwsA(isA<NativeSignInUnavailable>()),
      );
      expect(
        await NativeSessionAuthority.instance.bindAfterSignIn(port),
        isFalse,
      );
      expect(await port.logoutCurrentSession(), RevocationAck.indeterminate);
      expect(
        await port.revokeWithCapability(binding),
        RevocationAck.indeterminate,
      );
      expect(ceremonies, 0);
      expect(recording.requests, isEmpty);
      expect(rig.api.requests, isEmpty);
    });

    test(
        'control: with the switch forced on the provider yields the generated '
        'port on the shared ApiClient Dio', () async {
      final client = ApiClient(storage: appSecureStorage);
      final recording = RecordingAdapter()..body = bindReply();
      client.dio.httpClientAdapter = recording;
      rig.signedIn();
      final container = ProviderContainer(
        overrides: [apiClientProvider.overrideWithValue(client)],
      );
      addTearDown(container.dispose);

      final port = container.read(nativeLogoutPortProvider);
      expect(port, isA<GeneratedNativeSessionPort>());
      expect(
        (port as GeneratedNativeSessionPort).authenticated,
        same(client.dio),
      );
    });
  });

  group('ADR-012 7.1 bind custody', () {
    test(
        'a successful bind logs neither the backend session id nor the '
        'capability and writes nothing to SharedPreferences', () async {
      final lines = <String>[];
      final original = debugPrint;
      debugPrint = (String? message, {int? wrapWidth}) => lines.add('$message');
      addTearDown(() => debugPrint = original);
      rig.signedIn();
      rig.api.body = bindReply();

      expect(await rig.authority.bindAfterSignIn(rig.port()), isTrue);

      expect(lines.where((l) => l.contains(backendId)), isEmpty);
      expect(lines.where((l) => l.contains(capability)), isEmpty);
      expect((await SharedPreferences.getInstance()).getKeys(), isEmpty);
      expect(rig.keychain[revocationCapabilityKey(providerId)], isNotNull);
    });

    test(
        'a bind answered 401 is not re-sent: one refresh with no usable '
        'credential, then the sign-in is undone (draft A2): one provider '
        'sign-out and nothing held', () async {
      rig.authority.sdkBridge.sdkStartedOnSecureStore(value: true);
      rig.api.answer = Answer.unauthorized;
      var providerSignOuts = 0;
      await expectLater(
        gatedPrimaryAuthentication(
          rig.authority,
          () async => rig.signedIn(),
          sessionPort: rig.port(),
          providerSignOut: () async => providerSignOuts++,
        ),
        throwsA(isA<NativeSignInIncomplete>()),
      );
      expect(rig.api.requests, hasLength(1));
      expect(rig.refresher.calls, 1);
      expect(providerSignOuts, 1);
      expect(
        rig.keychain.keys,
        isNot(contains(revocationCapabilityKey(providerId))),
      );
      expect(await rig.holdsNoCredential(), isTrue);
    });

    for (final answer in [
      Answer.serverError,
      Answer.timeout,
      Answer.dropped,
    ]) {
      test(
          'a bind answered ${answer.name} stores no capability and undoes the '
          'sign-in (draft A2); a later logout has nothing to send', () async {
        rig.authority.sdkBridge.sdkStartedOnSecureStore(value: true);
        rig.api.answer = answer;
        var providerSignOuts = 0;
        await expectLater(
          gatedPrimaryAuthentication(
            rig.authority,
            () async => rig.signedIn(),
            sessionPort: rig.port(),
            providerSignOut: () async => providerSignOuts++,
          ),
          throwsA(isA<NativeSignInIncomplete>()),
        );
        expect(rig.api.requests, hasLength(1));
        expect(rig.refresher.calls, 0);
        expect(providerSignOuts, 1);
        expect(
          rig.keychain.keys,
          isNot(contains(revocationCapabilityKey(providerId))),
        );
        expect(
          await rig.authority.accessTokenForTransport(),
          isNull,
          reason: 'a failed bind undoes the sign-in (draft A2)',
        );

        rig.api.requests.clear();
        rig.api.answer = Answer.ok;
        final result = await logout(rig.port(), sessionId: providerId);
        expect(
          rig.api.requests,
          isEmpty,
          reason: 'nothing is held: online logout sends nothing',
        );
        expect(result.status, LogoutStatus.revocationPending);
        expect(await rig.holdsNoCredential(), isTrue);
      });
    }
  });
}
