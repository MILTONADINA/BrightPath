import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_service.dart' show AuthState, AuthStatus, authProvider;

/// True when a signed-in principal (user and tenant) holds a session, i.e.
/// when the authenticated reachability probe is actually sent for it
/// (`authenticated_reachability.dart` skips it without one). A locked entry's
/// read partition carries a user and tenant but is `unauthenticated` and holds
/// no credential, so it is not a principal here.
bool hasSyncPrincipal(AuthState auth) =>
    auth.status != AuthStatus.unauthenticated &&
    auth.user != null &&
    auth.tenantId != null;

/// Whether a sync principal is present (see [hasSyncPrincipal]).
final syncPrincipalPresentProvider = Provider<bool>(
  (ref) => ref.watch(authProvider.select(hasSyncPrincipal)),
);

/// Identity of the sync principal (user, tenant), or null without one.
typedef SyncPrincipalKey = ({String userId, String tenantId});

/// The principal's identity (see [hasSyncPrincipal]); other auth fields
/// (roles, school, time zone, token refresh) are not part of it.
SyncPrincipalKey? syncPrincipalKey(AuthState auth) => hasSyncPrincipal(auth)
    ? (userId: auth.user!.id, tenantId: auth.tenantId!)
    : null;

/// Changes only when the principal signs in, signs out or is replaced.
final syncPrincipalKeyProvider = Provider<SyncPrincipalKey?>(
  (ref) => ref.watch(authProvider.select(syncPrincipalKey)),
);
