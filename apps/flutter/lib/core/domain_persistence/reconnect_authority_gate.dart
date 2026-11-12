// Feature 14 FR-002 / US-14.3 (BP-BLUEPRINT-0030-001, scenario
// BP-BLUEPRINT-0030-AC-001): on the connectivity-restored transition the
// sync service asks this gate before it replays the offline queue.
//
// * Cached role, capability and settlement flags are never read as
//   authority: the reconciler records them only as discarded, and the local
//   copy is marked stale.
// * The NestJS authority snapshot is refetched and wins. It may come only
//   from the generated `brightpath_mobile_api` client over the authenticated
//   NestJS transport. No generated operation exists for it yet, so the fetch
//   is absent and the gate fails closed (no authority, replay held) whenever
//   the path is enabled. See the feature-14 open question recorded in
//   .git/p5-stage/g3-flutter-cached-authority/notes.md.
// * Pending intents are never dropped, edited or re-ordered here. They stay in
//   the durable queue and go back, unchanged, to the existing allowlisted
//   replay, where NestJS revalidates every effect.
//
// The first release profile is online-only, so the reconciler is disabled by
// [cachedAuthorityRevalidationEnabled]; while disabled the gate changes
// nothing and the existing reconnect replay runs exactly as before.

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'cached_authority.dart';

export 'cached_authority.dart' show PendingIntent;

/// In-memory working copy of authority-bearing state. It is display data only
/// and never grants anything. Never persisted to SharedPreferences.
class AuthorityCache {
  AuthoritySnapshot? _local;
  AuthoritySnapshot _server = AuthoritySnapshot.none;
  bool _stale = false;

  /// The local (possibly tampered) copy. Never authority.
  AuthoritySnapshot? get local => _local;

  /// The last NestJS snapshot; [AuthoritySnapshot.none] until revalidated.
  AuthoritySnapshot get serverAuthority => _server;

  /// True once a reconnect has discarded the local copy as authority.
  bool get stale => _stale;

  /// Records a local working copy (for offline display only).
  void writeLocal(AuthoritySnapshot snapshot) => _local = snapshot.copy();

  /// Server state wins: the local copy is marked stale and replaced.
  void applyServer(AuthoritySnapshot server, {required bool hadLocal}) {
    _server = server.copy();
    _local = _server;
    _stale = hadLocal;
  }
}

/// What the sync service may do after the gate has run.
enum ReconnectReplay {
  /// Path disabled for this profile: the existing replay runs unchanged.
  unchanged,

  /// NestJS state was applied: hand the preserved intents to the replay.
  afterRevalidation,

  /// NestJS state is unavailable: no authority and no replay (fail closed).
  held,
}

class ReconnectGateDecision<T> {
  const ReconnectGateDecision({
    required this.replay,
    required this.reconciliation,
  });

  final ReconnectReplay replay;
  final ReconnectReconciliation<T> reconciliation;

  bool get replayNow => replay != ReconnectReplay.held;

  /// The preserved intents, in order and unchanged.
  List<PendingIntent<T>> get intents => reconciliation.intentsForRevalidation;
}

class ReconnectAuthorityGate {
  ReconnectAuthorityGate({
    required AuthorityCache cache,
    ServerAuthorityFetch? fetchServerAuthority,
    CachedAuthorityReconciler reconciler = const CachedAuthorityReconciler(),
  }) : _cache = cache,
       _fetch = fetchServerAuthority,
       _reconciler = reconciler;

  final AuthorityCache _cache;
  final ServerAuthorityFetch? _fetch;
  final CachedAuthorityReconciler _reconciler;
  bool _replayHeld = false;

  /// True while the last reconnect could not revalidate NestJS state. The
  /// sync drain replays nothing while this is set.
  bool get replayHeld => _replayHeld;

  /// Runs on the offline -> online transition, before any replay.
  Future<ReconnectGateDecision<T>> onConnectivityRestored<T>(
    List<PendingIntent<T>> pendingIntents,
  ) async {
    final local = _cache.local;
    final result = await _reconciler.onReconnect<T>(
      cached: local,
      fetchServerAuthority: _fetch ?? _noGeneratedOperation,
      pendingIntents: pendingIntents,
    );
    final hadLocal = local != null && !local.isEmpty;
    final ReconnectReplay replay;
    switch (result.outcome) {
      case ReconnectOutcome.disabled:
        replay = ReconnectReplay.unchanged;
      case ReconnectOutcome.serverStateApplied:
        _cache.applyServer(result.authority, hadLocal: hadLocal);
        replay = ReconnectReplay.afterRevalidation;
      case ReconnectOutcome.serverUnavailable:
        _cache.applyServer(AuthoritySnapshot.none, hadLocal: hadLocal);
        replay = ReconnectReplay.held;
    }
    _replayHeld = replay == ReconnectReplay.held;
    return ReconnectGateDecision<T>(replay: replay, reconciliation: result);
  }

  static Future<AuthoritySnapshot> _noGeneratedOperation() async =>
      throw StateError(
        'No generated brightpath_mobile_api operation returns the authority '
        'snapshot; failing closed.',
      );
}

/// The process-wide working copy of authority-bearing state.
final authorityCacheProvider = Provider<AuthorityCache>(
  (ref) => AuthorityCache(),
);

/// The reconnect gate. Its server fetch stays absent (fail closed) until the
/// generated client exposes an authority-snapshot operation.
final reconnectAuthorityGateProvider = Provider<ReconnectAuthorityGate>(
  (ref) => ReconnectAuthorityGate(cache: ref.watch(authorityCacheProvider)),
);
