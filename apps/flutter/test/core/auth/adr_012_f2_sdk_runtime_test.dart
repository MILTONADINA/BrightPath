// ADR-012 F2 — the SDK does not refresh on its own or delete the entry.
//
// ADR-012's falsifier table demands F2 "against the pinned SDK versions": the
// real supabase_flutter 2.18.3 / gotrue 2.27.3 client, not a stand-in. The
// client here is the real one, built from the options the app bootstrap hands
// `Supabase.initialize` (native_session_bootstrap.dart), pointed at a loopback
// provider so any refresh, sign-out or recovery request is observable. The
// secure-storage channel is a fake, as it is the platform boundary.
//
//   (a) advance time past expiry with no request: the client holds an already
//       expired session, creates no autonomous refresh ticker and sends
//       nothing. The lib line it depends on is native_session_bootstrap.dart:33
//       `autoRefreshToken: false` (and :39): flipping it true makes the pinned
//       constructor call `startAutoRefresh()` (gotrue_client.dart:176), which
//       creates a periodic ticker and, with an expired session, refreshes
//       immediately.
//   (b) cold start with a stored refresh-only entry and auto-refresh off: the
//       entry is read, handed to the SDK, and left byte-for-byte unchanged with
//       no refresh call.
//   (c) the SDK's own `signedOut` event reaches the adapter's remove path
//       without deleting the entry; only the authority's fence + clear does.

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_key_hardware.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_bootstrap.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show AuthChangeEvent, AuthFlowType, GoTrueClient;

import 'native_custody_test_support.dart';

/// The provider token endpoint, counting every call the SDK makes. It answers
/// a refresh with a valid rotation, so a client that refreshed would succeed
/// and the failure stays visible as a request instead of an error.
class _CountingProvider {
  _CountingProvider._(this._server) {
    _server.listen(_handle);
  }

  static Future<_CountingProvider> start() async => _CountingProvider._(
        await HttpServer.bind(InternetAddress.loopbackIPv4, 0),
      );

  final HttpServer _server;
  final List<String> requests = [];

  String get url => 'http://127.0.0.1:${_server.port}/auth/v1';

  Future<void> _handle(HttpRequest request) async {
    requests.add('${request.method} ${request.uri.path}');
    await utf8.decodeStream(request);
    if (request.uri.path.endsWith('/logout')) {
      request.response.statusCode = 204;
    } else {
      request.response
        ..statusCode = 200
        ..headers.contentType = ContentType.json
        ..write(
          jsonEncode({
            'access_token': 'at-refreshed-by-sdk',
            'refresh_token': 'rt-rotated-by-sdk',
            'token_type': 'bearer',
            'expires_in': 3600,
            'user': const {
              'id': custodyUserId,
              'aud': 'authenticated',
              'app_metadata': <String, Object?>{},
              'user_metadata': <String, Object?>{},
              'created_at': '2026-01-01T00:00:00Z',
            },
          }),
        );
    }
    await request.response.close();
  }

  Future<void> close() => _server.close(force: true);
}

/// TestWidgetsFlutterBinding installs an HttpOverrides that answers every
/// dart:io request with 400 and opens no socket, so "no refresh call went out"
/// would hold even for an SDK that refreshed. This override restores the real
/// implementation and records every socket the SDK opens, so the absence of a
/// call is observable here as well as at the provider.
class _RealHttpOverrides extends HttpOverrides {
  final List<HttpClient> clients = [];

  @override
  HttpClient createHttpClient(SecurityContext? context) {
    final client = super.createHttpClient(context);
    clients.add(client);
    return client;
  }
}

Future<T> _realHttp<T>(Future<T> Function(_RealHttpOverrides http) body) {
  final overrides = _RealHttpOverrides();
  return HttpOverrides.runZoned(
    () => body(overrides),
    createHttpClient: overrides.createHttpClient,
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late InspectableSecureStorage storage;
  late NativeSessionAuthority authority;
  late _CountingProvider provider;

  setUp(() async {
    storage = InspectableSecureStorage();
    authority = NativeSessionAuthority(
      storage,
      persistSessionKey: custodyKey,
      activation: NativeCustodyActivation.enabledForTesting,
      authClient: () => null,
    );
    provider = await _CountingProvider.start();
  });

  tearDown(() => provider.close());

  /// The at-rest entry the authority writes: refresh-only, already expired.
  String atRestEntry() => withSessionGeneration(
        toRefreshOnlyRepresentation(
          jsonEncode(custodySession('at-live-0', 'rt-0').toJson()),
        ),
        'gen-cold-start',
      );

  /// The real pinned client, configured with exactly the bootstrap's options.
  GoTrueClient sdkClient() {
    final options = nativeAuthClientOptions(
      activation: NativeCustodyActivation.enabledForTesting,
      keyHardware: NativeKeyHardwareLevel.trustedEnvironment,
      secureAdapter: authority.localStorage(),
    );
    return GoTrueClient(
      url: provider.url,
      headers: const {'apikey': 'test-publishable'},
      autoRefreshToken: options.autoRefreshToken,
      flowType: AuthFlowType.implicit,
    );
  }

  test(
    'ADR-012 F2(a): the pinned SDK schedules no refresh ticker, so an expired '
    'session sends no refresh request',
    () => _realHttp((http) async {
      final durations = <Duration>[];
      final client = runZoned(
        sdkClient,
        zoneSpecification: ZoneSpecification(
          createTimer: (self, parent, zone, duration, callback) {
            durations.add(duration);
            return parent.createTimer(zone, duration, callback);
          },
          createPeriodicTimer: (self, parent, zone, period, callback) {
            durations.add(period);
            return parent.createPeriodicTimer(zone, period, callback);
          },
        ),
      );
      addTearDown(client.dispose);

      // gotrue schedules its ticker in the constructor only when auto-refresh
      // is on (gotrue_client.dart:176). The bootstrap turns it off.
      expect(durations, isEmpty);
      await client.setInitialSession(atRestEntry());
      // Time is past expiry: the SDK sees an expired session and would refresh
      // on its next tick if it owned one.
      expect(client.currentSession!.isExpired, isTrue);
      await Future<void>.delayed(const Duration(milliseconds: 300));
      expect(provider.requests, isEmpty);
      expect(http.clients, isEmpty);
    }),
  );

  test(
    'ADR-012 F2(a) positive control: the same harness sees the ticker and the '
    'refresh when auto-refresh is on, which the bootstrap never allows',
    () => _realHttp((http) async {
      final durations = <Duration>[];
      final client = runZoned(
        () => GoTrueClient(
          url: provider.url,
          headers: const {'apikey': 'test-publishable'},
          autoRefreshToken: true,
          flowType: AuthFlowType.implicit,
        ),
        zoneSpecification: ZoneSpecification(
          createPeriodicTimer: (self, parent, zone, period, callback) {
            durations.add(period);
            return parent.createPeriodicTimer(zone, period, callback);
          },
        ),
      );
      addTearDown(client.dispose);
      // This is the mutation witness for native_session_bootstrap.dart:33: the
      // only difference from the falsifier is the flag the bootstrap pins off.
      expect(durations, isNotEmpty);
      await client.setInitialSession(atRestEntry());
      client.startAutoRefresh();
      await Future<void>.delayed(const Duration(milliseconds: 300));
      client.stopAutoRefresh();
      expect(provider.requests, isNotEmpty);
      expect(http.clients, isNotEmpty);
    }),
  );

  test(
    'ADR-012 F2(b): cold start with the stored refresh-only entry through the '
    'pinned SDK changes nothing and refreshes nothing',
    () => _realHttp((http) async {
      final entry = atRestEntry();
      storage.entries[custodyKey] = entry;
      final port = authority.localStorage();
      expect(await port.hasAccessToken(), isTrue);
      final restored = await port.accessToken();
      expect(restored, entry);

      final client = sdkClient();
      addTearDown(client.dispose);
      // SupabaseAuth.initialize hands the stored value to setInitialSession.
      await client.setInitialSession(restored!);

      expect(provider.requests, isEmpty);
      expect(http.clients, isEmpty);
      expect(storage.entries[custodyKey], entry);
      expect(storage.entries.keys, [custodyKey]);
      expect(carriesReusableAccessToken(storage.entries[custodyKey]), isFalse);
      expect(client.currentSession!.isExpired, isTrue);
    }),
  );

  test(
    'ADR-012 F2(c): a real SDK signedOut event deletes nothing before the '
    'authority fences the generation',
    () => _realHttp((http) async {
      final entry = atRestEntry();
      storage.entries[custodyKey] = entry;
      final port = authority.localStorage();
      await port.accessToken();

      final client = sdkClient();
      addTearDown(client.dispose);
      await client.setInitialSession(entry);
      final events = <AuthChangeEvent>[];
      final subscription = client.onAuthStateChange.listen(
        (state) => events.add(state.event),
      );
      addTearDown(subscription.cancel);

      await client.signOut();
      expect(events, contains(AuthChangeEvent.signedOut));
      // What SupabaseAuth's signedOut handler asks the adapter to do.
      await port.removePersistedSession();
      expect(storage.entries[custodyKey], entry);

      // Only the authority's fence + clear removes it.
      await authority.clear();
      expect(storage.entries.containsKey(custodyKey), isFalse);
      expect(provider.requests, everyElement(contains('/logout')));
      expect(http.clients, hasLength(1));
    }),
  );
}
