// test/features/sync_repair/d1_reprobe_on_sign_in_test.dart
//
// iOS Simulator dry run 2026-12-18, D1 follow-up. Signed out, the
// reachability verdict comes from no authenticated probe. When a principal
// then signs in, that stale "offline" must not stand (and show "unreachable")
// until the backoff's next re-probe, up to 60 s later: the production
// connectivityProvider re-probes at once when a principal appears.
//
// Production chain: connectivityProvider -> isOnlineProvider ->
// syncStripStatusProvider -> SyncStatusStrip. Only the platform interface
// report (Wi-Fi present) and the HTTP answer of the probe are substituted.

import 'dart:async';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_state.dart';
import 'package:brightpath/features/sync_repair/widgets/sync_status_strip.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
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

final _en = lookupAppLocalizations(const Locale('en'));

class _WifiPlatform extends ConnectivityPlatform {
  final _changes = StreamController<List<ConnectivityResult>>.broadcast();
  Future<void> dispose() => _changes.close();
  @override
  Future<List<ConnectivityResult>> checkConnectivity() async =>
      const [ConnectivityResult.wifi];
  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged => _changes.stream;
}

class _SignInAuthNotifier extends FakeAuthNotifier {
  @override
  AuthState build() => const AuthState(status: AuthStatus.unauthenticated);

  void principalArrives() => state = const AuthState(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-1',
        tenantTimezone: 'Africa/Nairobi',
        roles: ['teacher'],
        user: User(
          id: 'user-a',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-01-01T00:00:00Z',
        ),
      );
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

  testWidgets('signing in re-probes at once: no stale "unreachable"',
      (tester) async {
    var answered = false; // signed out: no authenticated answer
    final probed = <String>[];
    final auth = _SignInAuthNotifier();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(() => auth),
          apiClientProvider
              .overrideWithValue(_probeAnswers(() => answered, probed)),
          syncStateProvider.overrideWithValue(const SyncState()),
        ],
        child: const MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: Scaffold(body: SyncStatusStrip()),
        ),
      ),
    );
    final container = ProviderScope.containerOf(
      tester.element(find.byType(SyncStatusStrip)),
    );
    // A long signed-out stay pushes the re-probe backoff to its 60 s cap.
    for (var i = 0; i < 200; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(container.read(isOnlineProvider), isFalse);
    expect(find.text(_en.syncStatusUnreachable), findsNothing);
    // Sign in right after a backoff re-probe, so the next one is ~60 s away
    // and only a sign-in-triggered probe can turn the verdict within 3 s.
    final before = probed.length;
    for (var i = 0; i < 70 && probed.length == before; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(probed.length, greaterThan(before));
    await tester.pump(const Duration(seconds: 1)); // confirmation attempt

    answered = true;
    auth.principalArrives();
    for (var i = 0; i < 3; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    expect(container.read(isOnlineProvider), isTrue);
    expect(find.text(_en.syncStatusUnreachable), findsNothing);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 61));
  });
}
