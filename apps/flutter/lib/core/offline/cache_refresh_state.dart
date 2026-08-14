part of 'cache_refresh_coordinator.dart';

final class _RangeRevision {
  const _RangeRevision(this.generation, this.contains);

  final int generation;
  final bool Function(Object? row) contains;
}

final class _CacheScopeState {
  Future<void> _tail = Future.value();
  int _pendingActions = 0;
  final Set<int> activeLoads = {};
  final Map<String, int> keyRevisions = {};
  final List<_RangeRevision> rangeRevisions = [];

  Future<R> run<R>(Future<R> Function() action) {
    final result = Completer<R>();
    _pendingActions++;
    _tail = _tail.then((_) async {
      try {
        result.complete(await action());
      } catch (error, stack) {
        result.completeError(error, stack);
      } finally {
        _pendingActions--;
      }
    });
    return result.future;
  }

  bool get canRetire => activeLoads.isEmpty && _pendingActions == 0;

  bool isProtected<T>(CacheLoadToken token, String key, T row) =>
      (keyRevisions[key] ?? 0) > token.generation ||
      rangeRevisions.any(
        (range) => range.generation > token.generation && range.contains(row),
      );

  void recordKeys(Iterable<String> keys, int generation) {
    for (final key in keys) {
      keyRevisions[key] = generation;
    }
  }

  void recordSnapshot<T>(
    CacheLoadToken token,
    Iterable<T> cached,
    Iterable<String> acceptedKeys,
    String Function(T row) keyOf,
    CacheKeyRange<T> coveredRange,
  ) {
    for (final row in cached) {
      if (coveredRange(row) && !isProtected(token, keyOf(row), row)) {
        keyRevisions[keyOf(row)] = token.generation;
      }
    }
    recordKeys(acceptedKeys, token.generation);
    rangeRevisions.add(
      _RangeRevision(token.generation, (row) => coveredRange(row as T)),
    );
  }

  void discardUnobservableRevisions() {
    if (activeLoads.isEmpty) {
      keyRevisions.clear();
      rangeRevisions.clear();
      return;
    }
    final oldest = activeLoads.reduce((a, b) => a < b ? a : b);
    keyRevisions.removeWhere((_, revision) => revision <= oldest);
    rangeRevisions.removeWhere((range) => range.generation <= oldest);
  }
}
