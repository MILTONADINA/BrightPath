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

  AuthState copyWith({AuthStatus? status, User? user, String? tenantId, List<String>? roles}) =>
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
        state = state.copyWith(status: AuthStatus.authenticated, user: session.user);
        await _fetchRolesAndTenant();
        SentryService.setUser(
          id: session.user.id,
          email: session.user.email,
          tenantId: state.tenantId,
        );
      } else {
        await _clearTokens();
        state = state.copyWith(status: AuthStatus.unauthenticated, user: null, tenantId: null, roles: []);
        SentryService.setUser(); // Clear user context on logout
      }
    });
  }

  /// Fetch the user's roles and tenant ID from the backend after authentication.
  Future<void> _fetchRolesAndTenant() async {
    try {
      final api = ref.read(apiClientProvider);

      // Fetch roles from GET /auth/roles → { roles: ['admin', ...] }
      final rolesResponse = await api.get<dynamic>('/auth/roles');
      final rolesData = rolesResponse.data;
      final rolesList = (rolesData is Map && rolesData['roles'] is List)
          ? (rolesData['roles'] as List).map((r) => r.toString()).toList()
          : <String>[];

      // Fetch profile from GET /users/me/profile → { id, tenant_id, ... }
      final profileResponse = await api.get<dynamic>('/users/me/profile');
      final profileData = profileResponse.data;
      final tenantId = (profileData is Map)
          ? profileData['tenant_id']?.toString()
          : null;

      state = state.copyWith(
        roles: rolesList,
        tenantId: tenantId,
      );
    } catch (e) {
      // Roles/profile fetch failed — user is authenticated but roles unknown
      debugPrint('[Auth] Failed to fetch roles/profile: $e');
    }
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
  }

  Future<void> _clearTokens() async {
    await _storage.delete(key: 'access_token');
    await _storage.delete(key: 'refresh_token');
  }
}

final authProvider = NotifierProvider<AuthNotifier, AuthState>(AuthNotifier.new);
