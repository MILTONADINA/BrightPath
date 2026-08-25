import 'package:supabase_flutter/supabase_flutter.dart';

/// Auth state
enum AuthStatus {
  unknown,
  authenticated,
  unauthenticated,
  passwordChangeRequired,
  mfaRequired,
  identityUnavailable,
}

class AuthState {
  final AuthStatus status;
  final User? user;
  final String? tenantId;
  final String? tenantTimezone;
  final String? organizationId;
  final List<String> roles;

  const AuthState({
    this.status = AuthStatus.unknown,
    this.user,
    this.tenantId,
    this.tenantTimezone,
    this.organizationId,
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
    String? tenantTimezone,
    String? organizationId,
    List<String>? roles,
    bool clearUser = false,
    bool clearTenant = false,
    bool clearTenantTimezone = false,
    bool clearOrganization = false,
  }) =>
      AuthState(
        status: status ?? this.status,
        user: clearUser ? null : (user ?? this.user),
        tenantId: clearTenant ? null : (tenantId ?? this.tenantId),
        tenantTimezone: clearTenantTimezone
            ? null
            : (tenantTimezone ?? this.tenantTimezone),
        organizationId:
            clearOrganization ? null : (organizationId ?? this.organizationId),
        roles: roles ?? this.roles,
      );

  /// R7-04: canonical signed-out state — user + tenant forced to null so the
  /// F-008 sync fence (`sessionUser == null → drain nothing`) actually holds.
  AuthState signedOut() => copyWith(
        status: AuthStatus.unauthenticated,
        roles: [],
        clearUser: true,
        clearTenant: true,
        clearTenantTimezone: true,
        clearOrganization: true,
      );
}
