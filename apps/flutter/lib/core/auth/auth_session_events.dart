part of 'auth_service.dart';

extension AuthSessionEvents on AuthNotifier {
  @visibleForTesting
  Future<void> handleAuthSessionEventForTesting(Session? session) {
    final event = _authEventTail.then(
      (_) => _applyAuthSessionEvent(session),
    );
    // Keep later auth events ordered even if one event fails. The returned
    // [event] still reports its own failure to its caller.
    _authEventTail = event.then<void>(
      (_) {},
      onError: (Object _, StackTrace __) {},
    );
    return event;
  }

  Future<void> _applyAuthSessionEvent(Session? session) async {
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
      return;
    }

    _hydrationGeneration++;
    await _clearTokens();
    // Cached-read wipe only: unsynced operations remain owner-fenced.
    await wipeOfflineData(ref);
    state = state.signedOut();
    ref.invalidate(syncStateProvider);
    SentryService.setUser();
  }
}
