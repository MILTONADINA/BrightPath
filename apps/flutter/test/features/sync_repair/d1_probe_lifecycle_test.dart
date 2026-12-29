// test/features/sync_repair/d1_probe_lifecycle_test.dart
//
// Verdict S4 (2026-12-18). connectivityProvider rebuilds its probe stream when
// the sync principal changes. Two properties were unpinned:
// - the replaced stream's re-probe loop stops on cancel (mutant V1e kept it
//   running: 397 probes in 600 s after 10 sign-in/out cycles instead of ~20);
// - only a change of principal (user, tenant) restarts the probe; any other
//   auth change keeps the running verdict (mutant V1c restarted on every
//   auth change).
//
// Production chain: authProvider -> syncPrincipalKeyProvider ->
// connectivityProvider -> isOnlineProvider. Only the platform interface report
// (Wi-Fi present) and the HTTP answer of the probe are substituted.

import 'dart:async';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:connectivity_plus_platform_interface/connectivity_plus_platform_interface.dart'
    show ConnectivityPlatform;
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';

class _WifiPlatform extends ConnectivityPlatform {
  final _changes = StreamController<List<ConnectivityResult>>.broadcast();
  Future<void> dispose() => _changes.close();
  @override
  Future<List<ConnectivityResult>> checkConnectivity() async =>
      const [ConnectivityResult.wifi];
  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged => _changes.stream;
}

User _user(String id) => User(
      id: id,
      appMetadata: const {},
      userMetadata: const {},
      aud: 'authenticated',
      createdAt: '2026-01-01T00:00:00Z',
    );

AuthState _principalState({
  String userId = 'user-a',
  String tenantId = 'tenant-1',
  List<String> roles = const ['teacher'],
  String timezone = 'Africa/Nairobi',
}) =>
    AuthState(
      status: AuthStatus.authenticated,
      tenantId: tenantId,
      tenantTimezone: timezone,
      roles: roles,
      user: _user(userId),
    );

class _SwitchingAuthNotifier extends FakeAuthNotifier {
  _SwitchingAuthNotifier({this.startWithPrincipal = false});

  final bool startWithPrincipal;

  @override
  AuthState build() => startWithPrincipal
      ? _principalState()
      : const AuthState(status: AuthStatus.unauthenticated);

  void principal({
    String userId = 'user-a',
    String tenantId = 'tenant-1',
    List<String> roles = const ['teacher'],
    String timezone = 'Africa/Nairobi',
  }) =>
      state = _principalState(
        userId: userId,
        tenantId: tenantId,
        roles: roles,
        timezone: timezone,
      );

  void noPrincipal() =>
      state = const AuthState(status: AuthStatus.unauthenticated);
}

ApiClient _probeAnswers(bool Function() up, List<String> probed) {
  final api = ApiClient(storage: FakeSecureStorage());
  api.dio.interceptors.insert(
    0,
    InterceptorsWrapper(
      onRequest: (options, handler) {
        probed.add(options.path);
        if (up()) {
          handler.resolve(
            Response<void>(requestOptions: options, statusCode: 200),
          );
        } else {
          handler.reject(
            DioException(
              requestOptions: options,
              type: DioExceptionType.connectionError,
            ),
          );
        }
      },
    ),
  );
  return api;
}

Future<ProviderContainer> _mount(
  WidgetTester tester,
  _SwitchingAuthNotifier auth,
  ApiClient api,
) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        authProvider.overrideWith(() => auth),
        apiClientProvider.overrideWithValue(api),
      ],
      child: const MaterialApp(home: SizedBox.shrink()),
    ),
  );
  return ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));
}

Future<void> _seconds(WidgetTester tester, int n) async {
  for (var i = 0; i < n; i++) {
    await tester.pump(const Duration(seconds: 1));
  }
}

void main() {
  late ConnectivityPlatform original;
  late _WifiPlatform wifi;
  setUp(() {
    original = ConnectivityPlatform.instance;
    wifi = _WifiPlatform();
    ConnectivityPlatform.instance = wifi;
  });
  tearDown(() async {
    await wifi.dispose();
    ConnectivityPlatform.instance = original;
  });

  testWidgets(
      'sign-in/out cycles leave one probe loop: a replaced stream stops '
      're-probing', (tester) async {
    final probed = <String>[];
    final auth = _SwitchingAuthNotifier();
    final container =
        await _mount(tester, auth, _probeAnswers(() => false, probed));
    final sub = container.listen(isOnlineProvider, (_, __) {});

    for (var cycle = 0; cycle < 10; cycle++) {
      auth.principal();
      await _seconds(tester, 3);
      auth.noPrincipal();
      await _seconds(tester, 3);
    }
    final before = probed.length;
    await _seconds(tester, 600);
    final during = probed.length - before;
    // One live loop on the capped backoff (5, 10, 20, 40, then 60 s; two
    // attempts per probe) sends ~22 requests in 600 s. Every leaked loop of
    // the 20 replaced streams would add about as many again.
    expect(during, greaterThan(0));
    expect(during, lessThanOrEqualTo(40));

    sub.close();
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 61));
  });

  testWidgets(
      'an auth change that keeps the principal does not restart the probe',
      (tester) async {
    final probed = <String>[];
    final auth = _SwitchingAuthNotifier(startWithPrincipal: true);
    final container =
        await _mount(tester, auth, _probeAnswers(() => true, probed));
    final verdicts = <bool>[];
    final sub = container.listen<bool>(
      isOnlineProvider,
      (_, next) => verdicts.add(next),
      fireImmediately: true,
    );
    await _seconds(tester, 3);
    expect(container.read(isOnlineProvider), isTrue);
    final before = probed.length;
    verdicts.clear();

    // Same user and tenant: new roles, then a new tenant time zone.
    auth.principal(roles: const ['teacher', 'nurse']);
    await _seconds(tester, 3);
    auth.principal(roles: const ['teacher', 'nurse'], timezone: 'Africa/Lagos');
    await _seconds(tester, 3);

    expect(
      probed.length,
      before,
      reason: 'no fresh probe for the same principal',
    );
    expect(verdicts, everyElement(isTrue));
    expect(container.read(isOnlineProvider), isTrue);

    sub.close();
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 61));
  });

  testWidgets('a different principal gets a fresh probe at once',
      (tester) async {
    final probed = <String>[];
    var up = true;
    final auth = _SwitchingAuthNotifier(startWithPrincipal: true);
    final container =
        await _mount(tester, auth, _probeAnswers(() => up, probed));
    final sub = container.listen(isOnlineProvider, (_, __) {});
    await _seconds(tester, 3);
    expect(container.read(isOnlineProvider), isTrue);

    // The verdict stream has settled (online: no further probes). A switch
    // to another user, or to another tenant, must be probed for itself.
    for (final next in [
      () => auth.principal(userId: 'user-b'),
      () => auth.principal(userId: 'user-b', tenantId: 'tenant-2'),
    ]) {
      final before = probed.length;
      up = false;
      next();
      await _seconds(tester, 3);
      expect(probed.length, greaterThan(before));
      expect(container.read(isOnlineProvider), isFalse);
      up = true;
      auth.noPrincipal();
      await _seconds(tester, 1);
      auth.principal();
      await _seconds(tester, 3);
      expect(container.read(isOnlineProvider), isTrue);
    }

    sub.close();
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 61));
  });
}
