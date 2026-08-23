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
library;
export 'cache_refresh_coordinator.dart';

import 'cache_refresh_coordinator.dart';

bool entireCacheScope<T>(T _) => true;

final class CacheRequestBudget {
  CacheRequestBudget(this.maximum) : assert(maximum > 0);

  final int maximum;
  int used = 0;

  bool claim() {
    if (used >= maximum) return false;
    used++;
    return true;
  }

  bool get exhausted => used >= maximum;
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
