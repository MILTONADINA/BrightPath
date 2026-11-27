part of 'auth_service.dart';

// `state` and `ref` below are AuthNotifier's OWN members, reached from a `part`
// of the very library that declares AuthNotifier — the split exists only to
// respect the 200-line Flutter file cap. The analyzer's protected/
// visible-for-testing rules are keyed on "instance member of a subclass of
// AnyNotifier" and cannot see that an extension in the same library qualifies,
// so each use below carries a line-scoped ignore. Nothing outside this library
// gains access; do NOT widen these to ignore_for_file or analysis_options.yaml.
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
      // ignore: invalid_use_of_protected_member, invalid_use_of_visible_for_testing_member
      if (state.status == AuthStatus.authenticated &&
          // ignore: invalid_use_of_protected_member, invalid_use_of_visible_for_testing_member
          state.user?.id == session.user.id) {
        SentryService.setUser(
          id: session.user.id,
          // ignore: invalid_use_of_protected_member, invalid_use_of_visible_for_testing_member
          tenantId: state.tenantId,
          // ignore: invalid_use_of_protected_member, invalid_use_of_visible_for_testing_member
          roles: state.roles,
        );
      }
      return;
    }

    _hydrationGeneration++;
    await _clearTokens();
    // Cached-read wipe plus conduct-draft rows and keys (US-60.8): unsynced
    // operations remain owner-fenced.
    // ignore: invalid_use_of_protected_member
    await wipeOfflineDataAndConductDrafts(ref);
    // ignore: invalid_use_of_protected_member, invalid_use_of_visible_for_testing_member
    state = state.signedOut();
    // ignore: invalid_use_of_protected_member
    ref.invalidate(syncStateProvider);
    // FR-005/FR-011: stop crash capture, purge queued envelopes, close the SDK.
    // withdraw() is idempotent and never throws, so sign-out is unchanged.
    unawaited(CrashConsentQueue.instance.withdraw());
    SentryService.setUser();
  }
}
