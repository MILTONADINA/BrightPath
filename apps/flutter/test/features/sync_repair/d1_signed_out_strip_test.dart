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

import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../helpers/fake_auth_notifier.dart';

final _en = lookupAppLocalizations(const Locale('en'));

class _SignedOutAuthNotifier extends FakeAuthNotifier {
  _SignedOutAuthNotifier(this._status);

  final AuthStatus _status;

  @override
  AuthState build() => AuthState(status: _status);
}

const _user = User(
  id: 'user-a',
  appMetadata: {},
  userMetadata: {},
  aud: 'authenticated',
  createdAt: '2026-01-01T00:00:00Z',
);

class _StateAuthNotifier extends FakeAuthNotifier {
  _StateAuthNotifier(this._state);

  final AuthState _state;

  @override
  AuthState build() => _state;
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

    // Each clause of hasSyncPrincipal, killed one at a time.
    const noPrincipal = {
      'tenant without a user': AuthState(
        status: AuthStatus.unknown,
        tenantId: 'tenant-1',
      ),
      'user without a tenant (hydrating)':
          AuthState(status: AuthStatus.unknown, user: _user),
      'locked-entry read partition (unauthenticated, user + tenant)': AuthState(
        status: AuthStatus.unauthenticated,
        user: _user,
        tenantId: 'tenant-1',
      ),
    };
    noPrincipal.forEach((label, state) {
      testWidgets('$label: no probe for a session, no unreachable text',
          (tester) async {
        await tester.pumpWidget(
          _host(auth: () => _StateAuthNotifier(state), probeReachable: false),
        );
        expect(find.text(_en.syncStatusUnreachable), findsNothing);
      });
    });

    testWidgets(
        'MFA-required principal (user + tenant) and a failed probe: '
        'unreachable is shown', (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => _StateAuthNotifier(
            const AuthState(
              status: AuthStatus.mfaRequired,
              user: _user,
              tenantId: 'tenant-1',
            ),
          ),
          probeReachable: false,
        ),
      );
      expect(find.text(_en.syncStatusUnreachable), findsOneWidget);
    });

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

    testWidgets('signed in and the probe succeeds: no strip', (tester) async {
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

  // Verdict S3 (2026-12-18): without a principal the strip makes no
  // reachability claim, but a visible open conflict or pending work is still
  // reported; an absent strip is the "synchronized" signal, so hiding it
  // there would make one unresolved conflict read as all changes synced.
  group('D1 sync strip: no principal still reports the visible queue', () {
    void expectNoClaimOfReachabilityOrSync() {
      expect(find.text(_en.syncStatusUnreachable), findsNothing);
      expect(find.text(_en.syncStatusSynchronized), findsNothing);
    }

    testWidgets('signed out, empty queue, no probe: hidden', (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => _SignedOutAuthNotifier(AuthStatus.unauthenticated),
          probeReachable: false,
        ),
      );
      expect(find.byKey(const ValueKey('sync-status-label')), findsNothing);
    });

    testWidgets('signed out with an open conflict: attention is shown',
        (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => _SignedOutAuthNotifier(AuthStatus.unauthenticated),
          probeReachable: false,
          state: const SyncState(conflictedCount: 1),
        ),
      );
      expect(find.text(_en.syncStatusAttention), findsOneWidget);
      expectNoClaimOfReachabilityOrSync();
    });

    testWidgets('signed out with a failed item: attention is shown',
        (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => _SignedOutAuthNotifier(AuthStatus.unknown),
          probeReachable: false,
          state: const SyncState(failedCount: 1),
        ),
      );
      expect(find.text(_en.syncStatusAttention), findsOneWidget);
      expectNoClaimOfReachabilityOrSync();
    });

    testWidgets('signed out with pending work only: pending is shown',
        (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => _SignedOutAuthNotifier(AuthStatus.unauthenticated),
          probeReachable: false,
          state: const SyncState(pendingCount: 2),
        ),
      );
      expect(find.text(_en.syncStatusPending), findsOneWidget);
      expectNoClaimOfReachabilityOrSync();
    });

    testWidgets(
        'locked-entry read partition with a conflict and pending work: '
        'attention is shown', (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => _StateAuthNotifier(
            const AuthState(
              status: AuthStatus.unauthenticated,
              user: _user,
              tenantId: 'tenant-1',
            ),
          ),
          probeReachable: false,
          state: const SyncState(conflictedCount: 1, pendingCount: 2),
        ),
      );
      expect(find.text(_en.syncStatusAttention), findsOneWidget);
      expectNoClaimOfReachabilityOrSync();
    });

    testWidgets('signed in, offline, conflict: unreachable is still shown',
        (tester) async {
      await tester.pumpWidget(
        _host(
          auth: () => FakeAuthNotifier(fakeUserId: 'user-a'),
          probeReachable: false,
          state: const SyncState(conflictedCount: 1),
        ),
      );
      expect(find.text(_en.syncStatusUnreachable), findsOneWidget);
    });
  });
}
