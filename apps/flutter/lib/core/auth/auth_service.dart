import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import '../api/api_client.dart';
import '../notifications/push_unregister.dart';
import '../monitoring/sentry_service.dart';
import '../offline/sync_service.dart';
import '../offline/conduct_draft_custody.dart';
import 'sync_session_fence.dart';
import '../../features/messaging/providers/messages_providers.dart';
import '../../features/dashboard/screens/home_screen.dart';
import '../../features/grades/screens/grades_screen.dart';
import '../../features/timetable/screens/timetable_screen.dart';
import '../../features/attendance/screens/attendance_list_screen.dart';
import 'app_secure_storage.dart';
import 'auth_actions.dart';
import 'auth_compliance_requirement.dart';
import 'auth_identity_fetcher.dart';
import 'auth_state.dart';
import 'auth_token_store.dart';

export 'auth_state.dart' show AuthState, AuthStatus;
export 'sync_session_fence.dart' show syncUserIdKey, syncTenantIdKey;

part 'auth_session_events.dart';

/// Auth notifier using Riverpod Notifier (v2 pattern)
class AuthNotifier extends Notifier<AuthState> {
  final FlutterSecureStorage _defaultStorage = appSecureStorage;
  int _hydrationGeneration = 0;
  Future<void> _authEventTail = Future<void>.value();

  /// Overridable only so cold-start tests exercise this notifier without a
  /// platform secure-storage channel.
  @protected
  FlutterSecureStorage get secureStorage => _defaultStorage;

  @protected
  Session? get currentSession => Supabase.instance.client.auth.currentSession;

  @override
  AuthState build() {
    final session = currentSession;
    // Defer until Riverpod has installed the returned state.
    Future<void>.microtask(initializeAuth);
    // Expose the already-known user synchronously so GoRouter retains an
    // /attendance cold-start deep link while cached roles are still hydrating.
    return AuthState(user: session?.user);
  }

  @protected
  Future<void> initializeAuth() => _init();

  Future<void> _init() async {
    final session = currentSession;
    if (session != null) {
      await hydrateSession(session);
    } else {
      await _clearTokens();
      state = state.copyWith(status: AuthStatus.unauthenticated);
    }

    Supabase.instance.client.auth.onAuthStateChange.listen((data) {
      unawaited(handleAuthSessionEventForTesting(data.session));
    });
  }

  /// Network + parsing logic lives in [AuthIdentityFetcher] for focused tests.
  Future<AuthIdentity> _fetchIdentity(String userId) async {
    final api = ref.read(apiClientProvider);
    final fetcher = AuthIdentityFetcher(
      (path) async => (await api.get<dynamic>(path)).data,
      storage: secureStorage,
      userId: userId,
    );
    return fetcher.fetch();
  }

  @visibleForTesting
  Future<void> hydrateSession(Session session) async {
    final generation = ++_hydrationGeneration;
    final sameUser = state.user?.id == session.user.id;
    final previousOrganizationId = sameUser ? state.organizationId : null;
    final hadLiveAuthority = sameUser &&
        (state.status == AuthStatus.authenticated ||
            state.status == AuthStatus.passwordChangeRequired ||
            state.status == AuthStatus.mfaRequired);
    state = AuthState(
      status: AuthStatus.unknown,
      user: session.user,
      roles: sameUser ? state.roles : const [],
      tenantId: sameUser ? state.tenantId : null,
      tenantTimezone: sameUser ? state.tenantTimezone : null,
      organizationId: sameUser ? state.organizationId : null,
    );
    if (!sameUser) await purgeConductDraftsOfOthers(ref, session.user.id);
    try {
      await _storeTokens(session);
      final identity = await _fetchIdentity(session.user.id);
      if (generation != _hydrationGeneration) return;
      if (!identity.isAvailable) {
        _publishIdentityUnavailable(session);
        return;
      }
      if (hadLiveAuthority &&
          previousOrganizationId != identity.organizationId) {
        // Keep the owner-fenced outbox; purge school read models + conduct.
        await wipeOfflineDataAndConductDrafts(ref);
        if (generation != _hydrationGeneration) return;
      }
      await writeSyncSessionTenantFence(secureStorage, identity.tenantId);
      if (generation != _hydrationGeneration) return;
      final complianceStatus = switch (identity.complianceRequirement) {
        AuthComplianceRequirement.passwordChange =>
          AuthStatus.passwordChangeRequired,
        AuthComplianceRequirement.mfa => AuthStatus.mfaRequired,
        AuthComplianceRequirement.none => AuthStatus.authenticated,
      };
      state = AuthState(
        status: complianceStatus,
        user: session.user,
        roles: identity.roles,
        tenantId: identity.tenantId,
        tenantTimezone: identity.tenantTimezone,
        organizationId: identity.organizationId,
      );
      ref.invalidate(syncStateProvider);
    } catch (error) {
      debugPrint('[Auth] Session hydration failed: $error');
      if (generation == _hydrationGeneration) {
        _publishIdentityUnavailable(session);
      }
    }
  }

  void _publishIdentityUnavailable(Session session) {
    state = AuthState(
      status: AuthStatus.identityUnavailable,
      user: session.user,
    );
  }

  /// Re-check global identity after compliance or a retryable hydration error.
  Future<void> refreshIdentityAfterCompliance() async {
    final session = currentSession;
    if (session == null) {
      state = state.signedOut();
      return;
    }
    await hydrateSession(session);
  }

  // signIn/resetPassword MUST stay real instance methods. As extension methods
  // they dispatched statically, which silently made every test fake's
  // `@override signIn(...)` inert and ran the live Supabase call instead. The
  // bodies live in auth_actions.dart only to respect the 200-line file cap.

  /// Sign in with a password; hydration is driven by the auth-state listener.
  Future<void> signIn({required String email, required String password}) =>
      supabaseSignIn(email: email, password: password);

  /// Send a password-reset email. Callers must surface a non-enumerating
  /// message — this never reveals whether the account exists.
  Future<void> resetPassword({required String email}) =>
      supabaseResetPassword(email: email);

  Future<void> signOut() async {
    // R48: unregister FCM token FIRST (still authenticated) so pushes stop.
    await unregisterPushToken(ref);
    try {
      ref.invalidate(conversationsProvider);
      ref.invalidate(syncQueueProvider);
      ref.invalidate(syncServiceProvider);
      ref.invalidate(syncStateProvider);
      ref.invalidate(dashboardStatsProvider);
      ref.invalidate(gradesProvider);
      ref.invalidate(timetableProvider);
      ref.invalidate(attendanceClassesProvider);
    } catch (e) {
      debugPrint('[Auth] Provider invalidation failed (non-fatal): $e');
    }

    await wipeOfflineDataAndConductDrafts(ref, purgeOwnerQueue: true); // R7-20
    await Supabase.instance.client.auth.signOut();
    await _clearTokens();
  }

  Future<void> _storeTokens(Session session) =>
      storeAuthTokens(secureStorage, session);
  Future<void> _clearTokens() => clearAuthTokens(secureStorage);

  @visibleForTesting
  Future<void> clearTokensForTesting() => _clearTokens();
}

final authProvider =
    NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);
