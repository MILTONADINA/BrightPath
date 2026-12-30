part of 'auth_service.dart';

/// Session custody restore and identity hydration for [AuthNotifier].
///
/// `AuthNotifier` extends this class, so every member is a REAL instance
/// member (a test fake's `@override hydrateSession(...)` still runs; extension
/// methods dispatch statically and would make it inert). It exists only to
/// respect the 200-line Flutter file cap.
abstract class AuthHydration extends Notifier<AuthState> {
  final FlutterSecureStorage _defaultStorage = appSecureStorage;
  int _hydrationGeneration = 0;
  Future<void> _authEventTail = Future<void>.value();

  /// Overridable only so cold-start tests exercise this notifier without a
  /// platform secure-storage channel.
  @protected
  FlutterSecureStorage get secureStorage => _defaultStorage;

  /// Assertion-safe outside a booted app (a unit test may build this notifier
  /// before `Supabase.initialize`); null then means "no SDK session yet".
  @protected
  Session? get currentSession => initializedNativeAuth()?.currentSession;

  /// ADR-012 4.3 + NATIVE_APP_ARCHITECTURE 5 launch step: the authority opens
  /// the one entry and validates/refreshes one session generation.
  ///
  /// The entry is read first, so a launch with no credential never calls the
  /// provider. An indeterminate refresh is not revocation: custody, the queue
  /// and the cached lease stay, and the app still opens offline (ADR-012 6).
  @visibleForTesting
  Future<void> restoreCustodySession() async {
    final authority = NativeSessionAuthority.forStorage(secureStorage);
    // Draft amendment A2: a credential with no bind record (the app died
    // between ceremony and bind) is purged before any refresh or request.
    var unbound = await authority.checkUnbound();
    final restored = unbound == true ? null : await authority.restoredSession();
    // Unreadable: restoredSession deleted an invalidated entry; ask again. A
    // still-unreadable (locked) store proves nothing, so no refresh either.
    unbound ??= await authority.checkUnbound();
    var rejected = unbound == true;
    var indeterminate = unbound == null;
    if (!rejected && !indeterminate) {
      try {
        rejected = await authority.refresh() == null;
      } on SessionRefreshUnavailable {
        // Locked storage/network failure is not revocation. Keep custody
        // intact and hydrate the last-known identity from the offline lease.
        indeterminate = true;
      }
    }
    if (rejected) {
      // No usable credential or an explicit provider rejection: fence the
      // generation, drop the credential, then typed sign-in (ADR-012 5).
      try {
        await _clearTokens();
      } catch (e) {
        debugPrint('[Auth] Rejected custody purge failed: $e');
      }
      // A rejected refresh is revocation (FR-018): conduct drafts and their
      // keys go before the signed-out state is published. Never throws.
      await purgeConductDraftCustody(ref);
      state = state.signedOut();
      return;
    }
    if (restored == null) {
      // F11: no entry restored, yet the refresh was indeterminate, not a
      // rejection: the entry is locked (an invalidated one is deleted, so its
      // refresh is rejected above). Scope reads only; it authorizes nothing.
      final readOnly = indeterminate && authority.activationEnabled
          ? await lockedEntryReadPartition(secureStorage)
          : null;
      state = readOnly ?? state.copyWith(status: AuthStatus.unauthenticated);
      return;
    }
    // The refreshed SDK session carries the in-memory access token; the stored
    // one grants nothing on its own.
    await hydrateSession(currentSession ?? restored);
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
      await writeSyncSessionOrganizationFence(
        secureStorage,
        identity.organizationId,
      );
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

  void _publishIdentityUnavailable(Session session) =>
      _publishUnavailable(session.user);

  void _publishUnavailable(User user) {
    state = AuthState(status: AuthStatus.identityUnavailable, user: user);
  }

  /// Re-check global identity after compliance or a retryable hydration error.
  ///
  /// ADR-012 5/INV-SEC-025: an indeterminate refresh keeps custody and leaves
  /// this retryable instead of throwing out of a bare button callback, so the
  /// identity-unavailable Retry still works offline.
  Future<void> refreshIdentityAfterCompliance() async {
    final authority = NativeSessionAuthority.forStorage(secureStorage);
    String? token;
    try {
      token = await authority.refresh();
    } on SessionRefreshUnavailable {
      final user = state.user;
      if (user == null) {
        state = state.signedOut();
      } else {
        _publishUnavailable(user);
      }
      return;
    }
    final session = currentSession;
    if (token == null || session == null) {
      state = state.signedOut();
      return;
    }
    await hydrateSession(session);
  }

  Future<void> _storeTokens(Session session) =>
      storeAuthTokens(secureStorage, session);

  Future<void> _clearTokens() => clearAuthTokens(secureStorage);

  @visibleForTesting
  Future<void> clearTokensForTesting() => _clearTokens();
}
