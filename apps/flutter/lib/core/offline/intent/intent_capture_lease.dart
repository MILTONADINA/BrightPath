import 'dart:convert';

import '../pull/authorization_lease.dart';
import '../pull/dataset_descriptor.dart';
import '../pull/lease_holder.dart' show MonotonicClock, StopwatchMonotonicClock;
import 'intent_partition.dart';

/// Stable refusal codes (never shown raw). The evaluation itself may also
/// answer `LEASE_EXPIRED`, `LEASE_REVOKED`, `LEASE_UNAVAILABLE` or
/// [reasonClockRollback].
const captureLeaseMissing = 'CAPTURE_LEASE.MISSING';
const captureLeaseGenerationUnknown = 'CAPTURE_LEASE.GENERATION_UNKNOWN';
const captureLeaseGenerationStale = 'CAPTURE_LEASE.GENERATION_STALE';
const captureLeaseCorrupt = 'CAPTURE_LEASE.CORRUPT';

/// Where the spent capture-lease custody is kept. Each value is written
/// before the capture it admits, so a restart cannot buy time back.
abstract class CaptureLeaseStore {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
}

/// Process-memory custody. Losing it on restart fails closed: with no lease,
/// capture is refused until the next successful bind observes a new one.
final class MemoryCaptureLeaseStore implements CaptureLeaseStore {
  final Map<String, String> _values = {};

  @override
  Future<String?> read(String key) async => _values[key];

  @override
  Future<void> write(String key, String value) async => _values[key] = value;
}

/// ADR-012 section 6 offline capture lease, held on the device.
///
/// NestJS issues the lease at each successful bind, scoped to principal,
/// tenant, school and session generation; [observe] records it. The length is
/// the server's (`expiresAt - serverObservedAt`), never a device constant.
/// [charge] spends it on every capture through the shared FR-003 evaluation:
/// consumption only grows, a wall clock behind the last seen instant locks it
/// ([reasonClockRollback]), and a lock or expiry holds until a live fetch
/// observes a new lease. No lease, an unknown generation or a lease for
/// another generation refuses capture (deny by default). The lease never
/// grants server authority.
class IntentCaptureLease {
  IntentCaptureLease({
    required CaptureLeaseStore store,
    MonotonicClock? monotonic,
    DateTime Function()? wallClock,
  })  : _store = store,
        _monotonic = monotonic ?? StopwatchMonotonicClock(),
        _wall = wallClock ?? DateTime.now;

  final CaptureLeaseStore _store;
  final MonotonicClock _monotonic;
  final DateTime Function() _wall;
  final Map<String, Duration> _lastMonotonic = {};

  static String keyFor(IntentPartition partition) => jsonEncode(
        [partition.principalId, partition.tenantId, partition.schoolId],
      );

  /// Records the lease a successful, authenticated bind returned. This is the
  /// only path that replaces the server fields.
  Future<void> observe({
    required IntentPartition partition,
    required String generation,
    required LeaseSummary lease,
    required DateTime serverObservedAt,
  }) async {
    final key = keyFor(partition);
    final custody = LeaseCustody.observed(lease, serverObservedAt, _wall());
    await _write(key, generation, custody);
    _lastMonotonic[key] = _monotonic.elapsed();
  }

  /// Charges one capture in [partition] under [generation]. Null admits it;
  /// otherwise the stable refusal reason. Spent custody is persisted first.
  Future<String?> charge(IntentPartition partition, String? generation) async {
    if (generation == null || generation.isEmpty) {
      return captureLeaseGenerationUnknown;
    }
    final key = keyFor(partition);
    final raw = await _store.read(key);
    if (raw == null) return captureLeaseMissing;
    final Object? stored;
    try {
      stored = jsonDecode(raw);
    } on FormatException {
      return captureLeaseCorrupt;
    }
    if (stored is! Map) return captureLeaseCorrupt;
    final custody = LeaseCustody.tryParse(stored['custody']);
    if (custody == null) return captureLeaseCorrupt;
    if (stored['generation'] != generation) return captureLeaseGenerationStale;
    final now = _monotonic.elapsed();
    final last = _lastMonotonic[key];
    final decision =
        evaluateLease(custody, _wall(), last == null ? null : now - last);
    await _write(key, generation, decision.custody);
    _lastMonotonic[key] = now;
    return decision.reason;
  }

  Future<void> _write(String key, String generation, LeaseCustody custody) =>
      _store.write(
        key,
        jsonEncode({'generation': generation, 'custody': custody.toJson()}),
      );
}
