import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../api/api_client.dart';
import '../monitoring/sentry_service.dart';
import '../offline/sync_service.dart';
import 'auth_offline_wipe.dart';
import '../../features/messaging/providers/messages_providers.dart';
import '../../features/dashboard/screens/home_screen.dart';
import '../../features/grades/screens/grades_screen.dart';
import '../../features/timetable/screens/timetable_screen.dart';
import '../../features/attendance/screens/attendance_list_screen.dart';
import 'auth_identity_fetcher.dart';

/// Secure-storage key holding the signed-in user's id, used to fence the
/// background-sync isolate's drain to the current user (F-008).
const syncUserIdKey = 'sync_user_id';

/// Auth state
enum AuthStatus { unknown, authenticated, unauthenticated }

class AuthState {
  final AuthStatus status;
  final User? user;
  final String? tenantId;
  final List<String> roles;

  const AuthState({
    this.status = AuthStatus.unknown,
    this.user,
    this.tenantId,
    this.roles = const [],
  });

  /// R7-04: a plain `field ?? this.field` copyWith can NEVER clear a nullable
  /// field — passing `user: null` is a no-op, so logout could not actually null
  /// out [user]/[tenantId] (the previous user/tenant survived). The dedicated
  /// [clearUser]/[clearTenant] flags force the field to null so the sign-out
  /// path can structurally reset the live auth state the sync-fence (F-008) and
  /// tenant-scoping both depend on. Keep them last so existing positional-free
  /// callers are unaffected.
  AuthState copyWith({
    AuthStatus? status,
    User? user,
    String? tenantId,
    List<String>? roles,
    bool clearUser = false,
    bool clearTenant = false,
  }) =>
      AuthState(
        status: status ?? this.status,
        user: clearUser ? null : (user ?? this.user),
        tenantId: clearTenant ? null : (tenantId ?? this.tenantId),
        roles: roles ?? this.roles,
      );

  /// R7-04: canonical signed-out state — user + tenant forced to null so the
  /// F-008 sync fence (`sessionUser == null → drain nothing`) actually holds.
  AuthState signedOut() => copyWith(
        status: AuthStatus.unauthenticated,
        roles: [],
        clearUser: true,
        clearTenant: true,
      );
}

/// Auth notifier using Riverpod Notifier (v2 pattern)
class AuthNotifier extends Notifier<AuthState> {
  final _storage = const FlutterSecureStorage();

  @override
  AuthState build() {
    _init();
    return const AuthState();
  }

  Future<void> _init() async {
    final session = Supabase.instance.client.auth.currentSession;
    if (session != null) {
      await _storeTokens(session);
      state = state.copyWith(
        status: AuthStatus.authenticated,
        user: session.user,
      );
      await _fetchRolesAndTenant();
    } else {
      state = state.copyWith(status: AuthStatus.unauthenticated);
    }

    Supabase.instance.client.auth.onAuthStateChange.listen((data) async {
      final session = data.session;
      if (session != null) {
        await _storeTokens(session);
        state = state.copyWith(
          status: AuthStatus.authenticated,
          user: session.user,
        );
        await _fetchRolesAndTenant();
        SentryService.setUser(
          id: session.user.id,
          email: session.user.email,
          tenantId: state.tenantId,
          roles: state.roles,
        );
      } else {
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

  /// Fetch the user's roles and tenant ID from the backend after authentication.
  /// Network + parsing logic lives in [AuthIdentityFetcher] so it can be
  /// unit-tested without a Riverpod ProviderScope.
  Future<void> _fetchRolesAndTenant() async {
    final api = ref.read(apiClientProvider);
    final fetcher = AuthIdentityFetcher(
      (path) async => (await api.get<dynamic>(path)).data,
    );
    final identity = await fetcher.fetch();
    // R8-24: a SIGNED_IN/TOKEN_REFRESHED event can resolve to a DIFFERENT user
    // without an intervening SIGNED_OUT (which clears via clearTenant). If the
    // post-switch identity fetch fails it returns AuthIdentity.empty (tenantId
    // null); a plain `tenantId ?? this.tenantId` would then NO-OP and retain the
    // PREVIOUS user's tenantId. Force-clear when the fetched tenant is null so a
    // failed fetch can never bleed the prior user's tenant context onto the new
    // session.
    state = state.copyWith(
      roles: identity.roles,
      tenantId: identity.tenantId,
      clearTenant: identity.tenantId == null,
    );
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
    // SECURITY: Invalidate all user-scoped providers on logout.
    // Prevents stale tenant data rendering for next user on shared devices.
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
    await _storage.write(key: 'access_token', value: session.accessToken);
    await _storage.write(key: 'refresh_token', value: session.refreshToken);
    // F-008: persist the session user id so the background-sync isolate (a
    // separate isolate with no Supabase session object) can fence its drain to
    // this user and never replay another user's ops under a stale token.
    await _storage.write(key: syncUserIdKey, value: session.user.id);
  }

  Future<void> _clearTokens() async {
    await _storage.delete(key: 'access_token');
    await _storage.delete(key: 'refresh_token');
    // F-008: drop the fencing identity on logout so the background isolate
    // pauses draining until the next user signs in.
    await _storage.delete(key: syncUserIdKey);
  }
}

final authProvider =
    NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);
