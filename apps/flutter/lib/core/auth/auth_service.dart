import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;
import '../api/api_client.dart';
import '../notifications/push_unregister.dart';
import '../monitoring/sentry_service.dart';
import '../offline/sync_service.dart';
import 'auth_offline_wipe.dart';
import '../../features/messaging/providers/messages_providers.dart';
import '../../features/dashboard/screens/home_screen.dart';
import '../../features/grades/screens/grades_screen.dart';
import '../../features/timetable/screens/timetable_screen.dart';
import '../../features/attendance/screens/attendance_list_screen.dart';
import 'auth_identity_fetcher.dart';
import 'auth_state.dart';

export 'auth_state.dart' show AuthState, AuthStatus;

/// Secure-storage key holding the signed-in user's id (fences the sync drain, F-008).
const syncUserIdKey = 'sync_user_id';

/// Auth notifier using Riverpod Notifier (v2 pattern)
class AuthNotifier extends Notifier<AuthState> {
  final FlutterSecureStorage _defaultStorage = const FlutterSecureStorage();
  int _hydrationGeneration = 0;

  /// Overridable only so cold-start tests exercise this notifier without a
  /// platform secure-storage channel.
  @protected
  FlutterSecureStorage get secureStorage => _defaultStorage;

  @protected
  Session? get currentSession => Supabase.instance.client.auth.currentSession;

  @override
  AuthState build() {
    final session = currentSession;
    // Defer until Riverpod has installed the returned state. Starting inline
    // reads `state` too early and can leave an offline cold start stuck on the
    // splash screen before cached roles can admit the teacher to attendance.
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
      state = state.copyWith(status: AuthStatus.unauthenticated);
    }

    Supabase.instance.client.auth.onAuthStateChange.listen((data) async {
      final session = data.session;
      if (session != null) {
        await hydrateSession(session);
        if (state.status == AuthStatus.authenticated &&
            state.user?.id == session.user.id) {
          SentryService.setUser(
            id: session.user.id,
            email: session.user.email,
            tenantId: state.tenantId,
            roles: state.roles,
          );
        }
      } else {
        _hydrationGeneration++;
        await _clearTokens();
        // R45: cached-READ wipe only — NOT the unsynced queue (F-008 fence).
        await wipeOfflineData(ref);
        // R7-04: signedOut() forces user/tenantId to null so the F-008 sync
        // fence ('sessionUser == null → drain nothing') structurally holds.
        state = state.signedOut();
        SentryService.setUser(); // Clear user context on logout
      }
    });
  }

  /// Hydrates tokens and identity before publishing `authenticated`.
  ///
  /// Publishing the session first with roles=[] made the router redirect an
  /// offline teacher from `/attendance` to `/home`; the later cached identity
  /// could not recover that lost destination.
  @visibleForTesting
  Future<void> hydrateSession(Session session) async {
    final generation = ++_hydrationGeneration;
    final sameUser = state.user?.id == session.user.id;
    state = AuthState(
      status: AuthStatus.unknown,
      user: session.user,
      roles: sameUser ? state.roles : const [],
      tenantId: sameUser ? state.tenantId : null,
    );
    await _storeTokens(session);
    final identity = await _fetchIdentity(session.user.id);
    if (generation != _hydrationGeneration) return;
    state = AuthState(
      status: AuthStatus.authenticated,
      user: session.user,
      roles: identity.roles,
      tenantId: identity.tenantId,
    );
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

  Future<void> signIn({required String email, required String password}) async {
    final response = await Supabase.instance.client.auth.signInWithPassword(
      email: email,
      password: password,
    );
    if (response.session != null) {
      await _storeTokens(response.session!);
    }
  }

  /// Send a password-reset email for [email]. Supabase delivers a recovery
  /// link to the address on file; the caller must surface a deliberately
  /// non-enumerating message (it does not reveal whether the account exists).
  /// The redirect targets the configured Supabase recovery page until a native
  /// set-new-password destination ships.
  Future<void> resetPassword({required String email}) async {
    await Supabase.instance.client.auth.resetPasswordForEmail(email);
  }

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

    await wipeOfflineData(ref); // R7-20: wipe cached PII + queued ops on logout
    await Supabase.instance.client.auth.signOut();
    await _clearTokens();
  }

  Future<void> _storeTokens(Session session) async {
    await secureStorage.write(key: 'access_token', value: session.accessToken);
    await secureStorage.write(
      key: 'refresh_token',
      value: session.refreshToken,
    );
    // F-008: persist the session user id so the background-sync isolate (a
    // separate isolate with no Supabase session object) can fence its drain to
    // this user and never replay another user's ops under a stale token.
    await secureStorage.write(key: syncUserIdKey, value: session.user.id);
  }

  Future<void> _clearTokens() async {
    // Capture the id before deleting the sync fence; otherwise the namespaced
    // role/tenant blob cannot be addressed and stale authority survives an
    // explicit sign-out or 401 hard-out at rest.
    final userId = await secureStorage.read(key: syncUserIdKey);
    await secureStorage.delete(key: 'access_token');
    await secureStorage.delete(key: 'refresh_token');
    // F-008: drop the fencing identity on logout so the background isolate
    // pauses draining until the next user signs in.
    await secureStorage.delete(key: syncUserIdKey);
    if (userId != null) {
      await secureStorage.delete(key: 'auth_identity_$userId');
    }
  }

  @visibleForTesting
  Future<void> clearTokensForTesting() => _clearTokens();
}

final authProvider =
    NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);
