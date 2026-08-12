/// The single contract for server-to-offline-cache refreshes.
///
/// * I1 — a successful authoritative empty response clears its covered scope,
///   while a failed request writes nothing. This prevents deleted messages or
///   clinic visits resurrecting offline after an empty refresh.
/// * I2 — capped or partial responses only upsert. This prevents the clinic
///   endpoint's newest-100 cap from deleting older valid medical history.
/// * I3 — pruning is delayed until a complete response and restricted by
///   [coveredRange]. This reconciles a soft-deleted page-two message without
///   treating either page as a whole-conversation snapshot.
/// * I4 — [CacheLoadToken] is claimed when a load starts and rechecked directly
///   before every write. This prevents a disposed conversation controller's
///   late initial response from replacing a newer controller's cache.
/// * I5 — persisted shapes use [encodeVersionedCachePayload] and migrate legacy
///   shapes through [decodeVersionedCachePayload]. This keeps the pre-fence
///   attendance `{"known_absent":true}` marker usable after an app upgrade.
/// * I6 — [firstContiguousOverlap] stops incremental paging at the first row
///   already in the pre-request contiguous history. This prevents reconnect
///   from paging to the oldest cached message and exhausting its budget.
typedef CacheKeyRange<T> = bool Function(T row);

enum CacheApplyOutcome {
  ignoredFailedRequest,
  ignoredStaleLoad,
  noChange,
  upserted,
  reconciled,
}

final Map<String, int> _latestLoadByScope = {};
int _nextLoadGeneration = 0;

/// Monotonic, cross-instance ownership of writes to one durable cache scope.
final class CacheLoadToken {
  CacheLoadToken._(this.scope, this.generation);

  final String scope;
  final int generation;

  bool get isCurrent => _latestLoadByScope[scope] == generation;

  /// Invalidates this load on disposal without superseding a newer owner.
  void invalidate() {
    if (isCurrent) _latestLoadByScope.remove(scope);
  }
}

/// Must be called before the request starts, not after its response arrives.
CacheLoadToken beginScopedCacheLoad(String scope) {
  final token = CacheLoadToken._(scope, ++_nextLoadGeneration);
  _latestLoadByScope[scope] = token.generation;
  return token;
}

bool entireCacheScope<T>(T _) => true;

/// Applies one successful response according to completeness and key coverage.
///
/// [responseIsPartialOrCapped] forbids pruning. Otherwise cached rows inside
/// [coveredRange] are reconciled against [serverRows], while rows outside that
/// range survive. A failed request neither reads nor writes the cache.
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
  final incoming = <String, T>{};
  for (final row in serverRows) {
    final key = keyOf(row);
    if (key.isNotEmpty) incoming[key] = row;
  }
  if (responseIsPartialOrCapped) {
    if (incoming.isEmpty) return CacheApplyOutcome.noChange;
    if (!loadToken.isCurrent) return CacheApplyOutcome.ignoredStaleLoad;
    await upsertRows(incoming.values.toList(growable: false));
    return CacheApplyOutcome.upserted;
  }

  if (!loadToken.isCurrent) return CacheApplyOutcome.ignoredStaleLoad;
  final next = <String, T>{};
  for (final cached in await readCached()) {
    final key = keyOf(cached);
    if (key.isNotEmpty && !coveredRange(cached)) next[key] = cached;
  }
  next.addAll(incoming);
  // I4's commit-point check: no await may occur between this and the write.
  if (!loadToken.isCurrent) return CacheApplyOutcome.ignoredStaleLoad;
  await replaceRows(next.values.toList(growable: false));
  return CacheApplyOutcome.reconciled;
}

const cacheFormatVersionKey = '_brightpath_cache_version';
const cacheFormatPayloadKey = 'payload';

Map<String, dynamic> encodeVersionedCachePayload({
  required int version,
  required Map<String, dynamic> payload,
}) =>
    {cacheFormatVersionKey: version, cacheFormatPayloadKey: payload};

/// Decodes the current envelope or explicitly migrates an unversioned record.
Map<String, dynamic>? decodeVersionedCachePayload({
  required Map<String, dynamic> record,
  required int currentVersion,
  required Map<String, dynamic>? Function(Map<String, dynamic> legacy)
      migrateLegacy,
}) {
  final version = record[cacheFormatVersionKey];
  if (version == null) return migrateLegacy(record);
  if (version != currentVersion) return null;
  final payload = record[cacheFormatPayloadKey];
  return payload is Map ? Map<String, dynamic>.from(payload) : null;
}

/// Returns the first page row present in a contiguous history segment captured
/// before backfill. Callers must exclude realtime outliers beyond a known gap.
T? firstContiguousOverlap<T>({
  required Iterable<T> page,
  required Set<String> knownKeys,
  required String Function(T row) keyOf,
}) {
  for (final row in page) {
    if (knownKeys.contains(keyOf(row))) return row;
  }
  return null;
}
