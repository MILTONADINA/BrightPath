import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../api/api_client.dart';
import '../monitoring/sentry_service.dart';
import '../offline/sync_service.dart';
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

  AuthState copyWith({
    AuthStatus? status,
    User? user,
    String? tenantId,
    List<String>? roles,
  }) =>
      AuthState(
        status: status ?? this.status,
        user: user ?? this.user,
        tenantId: tenantId ?? this.tenantId,
        roles: roles ?? this.roles,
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
        state = state.copyWith(
          status: AuthStatus.unauthenticated,
          user: null,
          tenantId: null,
          roles: [],
        );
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
    state = state.copyWith(
      roles: identity.roles,
      tenantId: identity.tenantId,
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
