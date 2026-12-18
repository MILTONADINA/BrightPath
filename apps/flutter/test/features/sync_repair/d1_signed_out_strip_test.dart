// test/features/sync_repair/d1_signed_out_strip_test.dart
//
// iOS Simulator dry run 2026-12-18, D1: the signed-out sign-in screen said
// "the BrightPath server is unreachable" although the server answered 200.
// Signed out, the authenticated probe is never sent
// (authenticated_reachability.dart), so a false isOnlineProvider means "no
// probe ran", not "the probe failed". The strip must show nothing then, and
// must still show a real failed probe for a signed-in principal.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_state.dart';
import 'package:brightpath/features/sync_repair/widgets/sync_status_strip.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';

import '../../helpers/fake_auth_notifier.dart';

final _en = lookupAppLocalizations(const Locale('en'));

class _SignedOutAuthNotifier extends FakeAuthNotifier {
  _SignedOutAuthNotifier(this._status);

  final AuthStatus _status;

  @override
  AuthState build() => AuthState(status: _status);
}

Widget _host({
  required AuthNotifier Function() auth,
  required bool probeReachable,
  SyncState state = const SyncState(),
}) =>
    ProviderScope(
      overrides: [
        authProvider.overrideWith(auth),
        syncStateProvider.overrideWithValue(state),
        isOnlineProvider.overrideWithValue(probeReachable),
      ],
      child: const MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(body: SyncStatusStrip()),
      ),
    );

void main() {
  group('D1 sync strip: signed out is not "unreachable"', () {
    for (final status in [AuthStatus.unauthenticated, AuthStatus.unknown]) {
      testWidgets('signed out ($status), no probe ran: no unreachable text',
          (tester) async {
        await tester.pumpWidget(
          _host(
            auth: () => _SignedOutAuthNotifier(status),
            probeReachable: false,
          ),
        );
        expect(find.text(_en.syncStatusUnreachable), findsNothing);
        expect(find.byKey(const ValueKey('sync-status-label')), findsNothing);
      });
    }

    testWidgets('signed in and the probe fails: unreachable is shown',
        (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => FakeAuthNotifier(fakeUserId: 'user-a'),
          probeReachable: false,
        ),
      );
      expect(find.text(_en.syncStatusUnreachable), findsOneWidget);
    });

    testWidgets('signed in and the probe succeeds: no strip',
        (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => FakeAuthNotifier(fakeUserId: 'user-a'),
          probeReachable: true,
        ),
      );
      expect(find.text(_en.syncStatusUnreachable), findsNothing);
      expect(find.byKey(const ValueKey('sync-status-label')), findsNothing);
    });

    testWidgets('signed in, probe ok, a pending change still shows',
        (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => FakeAuthNotifier(fakeUserId: 'user-a'),
          probeReachable: true,
          state: const SyncState(pendingCount: 1),
        ),
      );
      expect(find.text(_en.syncStatusPending), findsOneWidget);
    });
  });
}
