import '../pull/dataset_descriptor.dart';
import 'intent_capture_lease.dart';
import 'intent_partition.dart';

/// Stable reasons a bind's capture lease was not observed as active (never
/// shown raw). [captureLeaseGenerationUnknown] and [captureLeaseCorrupt] from
/// the lease itself are reused.
const bindLeaseMissing = 'BIND_LEASE.MISSING';
const bindLeaseScopeMismatch = 'BIND_LEASE.SCOPE_MISMATCH';
const bindLeaseGenerationMismatch = 'BIND_LEASE.GENERATION_MISMATCH';
const bindLeaseUnavailable = 'BIND_LEASE.UNAVAILABLE';

/// Records the ADR-012 section 6 capture lease a successful NestJS bind
/// returned (`captureLease` in the bind response). Null when an active lease
/// was observed; otherwise the reason capture stays refused.
///
/// The lease is observed only for the signed-in [partition] and current
/// [generation] it names. A lease the server issued as not active, for this
/// principal, replaces any earlier one so capture is refused (the newest
/// server statement wins). A malformed or foreign lease changes nothing.
Future<String?> observeBindCaptureLease({
  required IntentCaptureLease lease,
  required Object? bindData,
  required IntentPartition? partition,
  required String? generation,
}) async {
  if (generation == null || generation.isEmpty) {
    return captureLeaseGenerationUnknown;
  }
  if (partition == null) return bindLeaseScopeMismatch;
  final raw = bindData is Map ? bindData['captureLease'] : null;
  if (raw is! Map) return bindLeaseMissing;
  final leaseId = raw['leaseId'];
  final state = raw['state'];
  final issuedAt = _date(raw['issuedAt']);
  final expiresAt = _date(raw['expiresAt']);
  if (leaseId is! String || leaseId.isEmpty || issuedAt == null) {
    return captureLeaseCorrupt;
  }
  if (raw['principalId'] != partition.principalId) {
    return bindLeaseScopeMismatch;
  }
  final active = state == 'active';
  if (active && (expiresAt == null || !expiresAt.isAfter(issuedAt))) {
    return captureLeaseCorrupt;
  }
  if (active) {
    if (raw['tenantId'] != partition.tenantId ||
        raw['schoolId'] != partition.schoolId) {
      return bindLeaseScopeMismatch;
    }
    if (raw['generation'] != generation) return bindLeaseGenerationMismatch;
  }
  await lease.observe(
    partition: partition,
    generation: generation,
    lease: LeaseSummary(
      leaseId: leaseId,
      state: active ? LeaseState.active : LeaseState.unavailable,
      issuedAt: issuedAt,
      expiresAt: active ? expiresAt : null,
      token: null,
    ),
    serverObservedAt: issuedAt,
  );
  return active ? null : bindLeaseUnavailable;
}

DateTime? _date(Object? raw) =>
    raw is String ? DateTime.tryParse(raw)?.toUtc() : null;
