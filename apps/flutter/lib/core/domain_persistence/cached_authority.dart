// Feature 14 FR-002 (BP-BLUEPRINT-0030-001): local data supports work but is
// never authority.
//
// On reconnect any cached role, capability or settlement flag is discarded as
// authority; the NestJS state is refetched and wins; the user's pending
// intents are preserved unchanged and handed back for server revalidation
// (the server decides whether each one is still permitted). If the refetch
// fails, the result is "no authority" (fail closed), never the cached copy.
//
// The first release profile is online-only (feature 14 Testing Strategy,
// row "Device"), so this path is disabled behind
// [cachedAuthorityRevalidationEnabled] until an offline profile enables it.

/// Disabled: the first profile is online-only.
const bool cachedAuthorityRevalidationEnabled = false;

/// A snapshot of authority-bearing state, cached or from the server.
class AuthoritySnapshot {
  const AuthoritySnapshot({
    this.roles = const <String>{},
    this.capabilities = const <String>{},
    this.settlementState,
  });

  /// No authority at all (used when the server state is unavailable).
  static const AuthoritySnapshot none = AuthoritySnapshot();

  final Set<String> roles;
  final Set<String> capabilities;

  /// Server settlement status of a money effect (e.g. SETTLED); null = unknown.
  final String? settlementState;

  bool get isEmpty =>
      roles.isEmpty && capabilities.isEmpty && settlementState == null;

  AuthoritySnapshot copy() => AuthoritySnapshot(
    roles: Set.unmodifiable(roles),
    capabilities: Set.unmodifiable(capabilities),
    settlementState: settlementState,
  );
}

/// A user intent recorded while offline. It carries no authority itself.
class PendingIntent<T> {
  const PendingIntent({
    required this.intentId,
    required this.operation,
    required this.payload,
  });

  /// Client-generated idempotency key, sent unchanged on replay.
  final String intentId;

  /// Allowlisted operation name (never an arbitrary HTTP request).
  final String operation;
  final T payload;
}

enum ReconnectOutcome {
  /// The path is disabled for this release profile; nothing was changed.
  disabled,

  /// Server state was refetched and replaces the cached authority.
  serverStateApplied,

  /// Server state could not be fetched; authority is empty until it can be.
  serverUnavailable,
}

class ReconnectReconciliation<T> {
  const ReconnectReconciliation({
    required this.outcome,
    required this.authority,
    required this.intentsForRevalidation,
    required this.discardedCachedAuthority,
  });

  final ReconnectOutcome outcome;

  /// The only authority the app may use after reconnect.
  final AuthoritySnapshot authority;

  /// Every pending intent, in order and unchanged, for server revalidation.
  final List<PendingIntent<T>> intentsForRevalidation;

  /// True when a cached snapshot existed and was dropped as authority.
  final bool discardedCachedAuthority;

  /// Server revalidation is always required; local approval never suffices.
  bool get requiresServerRevalidation =>
      outcome != ReconnectOutcome.disabled && intentsForRevalidation.isNotEmpty;
}

typedef ServerAuthorityFetch = Future<AuthoritySnapshot> Function();

class CachedAuthorityReconciler {
  const CachedAuthorityReconciler({
    this.enabled = cachedAuthorityRevalidationEnabled,
  });

  final bool enabled;

  /// Reconcile on reconnect. [cached] is never read for its values: it is
  /// only recorded as discarded.
  Future<ReconnectReconciliation<T>> onReconnect<T>({
    required AuthoritySnapshot? cached,
    required ServerAuthorityFetch fetchServerAuthority,
    required List<PendingIntent<T>> pendingIntents,
  }) async {
    final intents = List<PendingIntent<T>>.unmodifiable(pendingIntents);
    if (!enabled) {
      return ReconnectReconciliation<T>(
        outcome: ReconnectOutcome.disabled,
        authority: AuthoritySnapshot.none,
        intentsForRevalidation: intents,
        discardedCachedAuthority: false,
      );
    }
    final hadCache = cached != null && !cached.isEmpty;
    AuthoritySnapshot server;
    try {
      server = (await fetchServerAuthority()).copy();
    } catch (_) {
      return ReconnectReconciliation<T>(
        outcome: ReconnectOutcome.serverUnavailable,
        authority: AuthoritySnapshot.none,
        intentsForRevalidation: intents,
        discardedCachedAuthority: hadCache,
      );
    }
    return ReconnectReconciliation<T>(
      outcome: ReconnectOutcome.serverStateApplied,
      authority: server,
      intentsForRevalidation: intents,
      discardedCachedAuthority: hadCache,
    );
  }
}
