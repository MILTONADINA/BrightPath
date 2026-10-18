import 'dart:async';

part 'cache_refresh_state.dart';

typedef CacheKeyRange<T> = bool Function(T row);

enum CacheApplyOutcome {
  ignoredFailedRequest,
  ignoredStaleLoad,
  noChange,
  upserted,
  reconciled,
}

final Map<String, int> _latestLoadByLogicalScope = {};
final Map<String, _CacheScopeState> _states = {};
int _nextCacheGeneration = 0;

final class CacheLoadToken {
  CacheLoadToken._(
    this.logicalScope,
    this.durableScope,
    this.generation,
    this._state,
  );

  final String logicalScope;
  final String durableScope;
  final int generation;
  final _CacheScopeState _state;
  bool _invalidated = false;

  bool get isCurrent =>
      !_invalidated && _latestLoadByLogicalScope[logicalScope] == generation;

  void invalidate() {
    if (_invalidated) return;
    _invalidated = true;
    if (_latestLoadByLogicalScope[logicalScope] == generation) {
      _latestLoadByLogicalScope.remove(logicalScope);
    }
    _state.activeLoads.remove(generation);
    _state.discardUnobservableRevisions();
  }
}

CacheLoadToken beginScopedCacheLoad(
  String logicalScope, {
  String? durableScope,
}) {
  final generation = ++_nextCacheGeneration;
  final cacheScope = durableScope ?? logicalScope;
  final previous = _states[cacheScope];
  final state =
      previous == null || previous.canRetire ? _CacheScopeState() : previous;
  _states[cacheScope] = state;
  state.activeLoads.add(generation);
  _latestLoadByLogicalScope[logicalScope] = generation;
  return CacheLoadToken._(logicalScope, cacheScope, generation, state);
}

Future<CacheApplyOutcome> applyAdditiveCacheRows<T>({
  required String durableScope,
  required Iterable<T> rows,
  required String Function(T row) keyOf,
  required Future<void> Function(List<T> rows) upsertRows,
}) async {
  final incoming = _keyed(rows, keyOf);
  if (incoming.isEmpty) return CacheApplyOutcome.noChange;
  final state = _states.putIfAbsent(durableScope, _CacheScopeState.new);
  return state.run(() async {
    await upsertRows(incoming.values.toList(growable: false));
    final revision = ++_nextCacheGeneration;
    state.recordKeys(incoming.keys, revision);
    return CacheApplyOutcome.upserted;
  });
}

Future<CacheApplyOutcome> applyAuthoritativeSnapshot<T>({
  required bool requestSucceeded,
  required bool responseIsPartialOrCapped,
  required Iterable<T> serverRows,
  required String Function(T row) keyOf,
  required CacheKeyRange<T> coveredRange,
  required CacheLoadToken loadToken,
  required Future<List<T>> Function() readCached,
  required Future<void> Function(List<T> rows) upsertRows,
  required Future<void> Function(List<T> rows) replaceRows,
}) async {
  if (!requestSucceeded) return CacheApplyOutcome.ignoredFailedRequest;
  final incoming = _keyed(serverRows, keyOf);
  return loadToken._state.run(() async {
    if (!loadToken.isCurrent) return CacheApplyOutcome.ignoredStaleLoad;
    if (responseIsPartialOrCapped) {
      final accepted = <String, T>{};
      for (final entry in incoming.entries) {
        if (!loadToken._state.isProtected(loadToken, entry.key, entry.value)) {
          accepted[entry.key] = entry.value;
        }
      }
      if (accepted.isEmpty) return CacheApplyOutcome.noChange;
      if (!loadToken.isCurrent) return CacheApplyOutcome.ignoredStaleLoad;
      await upsertRows(accepted.values.toList(growable: false));
      loadToken._state.recordKeys(accepted.keys, loadToken.generation);
      return CacheApplyOutcome.upserted;
    }

    final cached = await readCached();
    if (!loadToken.isCurrent) return CacheApplyOutcome.ignoredStaleLoad;
    final next = <String, T>{};
    final protectedKeys = <String>{};
    for (final row in cached) {
      final key = keyOf(row);
      if (key.isEmpty) continue;
      final protected = loadToken._state.isProtected(loadToken, key, row);
      if (!coveredRange(row) || protected) next[key] = row;
      if (protected) protectedKeys.add(key);
    }
    final accepted = <String, T>{};
    for (final entry in incoming.entries) {
      if (!protectedKeys.contains(entry.key) &&
          !loadToken._state.isProtected(
            loadToken,
            entry.key,
            entry.value,
          )) {
        accepted[entry.key] = entry.value;
      }
    }
    next.addAll(accepted);
    if (!loadToken.isCurrent) return CacheApplyOutcome.ignoredStaleLoad;
    await replaceRows(next.values.toList(growable: false));
    loadToken._state.recordSnapshot(
      loadToken,
      cached,
      accepted.keys,
      keyOf,
      coveredRange,
    );
    return CacheApplyOutcome.reconciled;
  });
}

Map<String, T> _keyed<T>(Iterable<T> rows, String Function(T row) keyOf) {
  final keyed = <String, T>{};
  for (final row in rows) {
    final key = keyOf(row);
    if (key.isNotEmpty) keyed[key] = row;
  }
  return keyed;
}
