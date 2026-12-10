import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../offline/envelope_admission.dart';
import '../../offline/envelope_bootstrap.dart' show admittedOfflineBoundary;
import '../../offline/offline_envelope_contract.dart';
import 'connectivity_monitor.dart';

export '../../offline/native_operation_gate.dart' show NativeOperationGate;

/// Native offline boundary (feature 27 FR-003, FR-004, US-27.4;
/// BP-NATIVE-OFFLINE-BOUNDARY-001).
///
/// Offline support activates per named operation only after release admission
/// with exact profile evidence. Installing the app enables nothing: the
/// admitted set comes only from the release profile. FIRST_SCHOOL_PORTAL_V1
/// does not include the native apps (profile section 4), so it admits no
/// operation and every gated entry is absent online and offline.
///
/// Feature 39 FR-001/FR-002 (US-39.1): an operation is offline-capable only
/// when an admitted, complete [OfflineEnvelope] in the same profile names it.
/// Operation-level `offline: true` without such an envelope promises nothing.

/// Catalogue operation id of the payment-settlement initiation. Working label
/// until LB-09 assigns catalogue ids.
const paymentSettlementOperationId = 'payment.settlement.initiate';

/// One catalogue operation the release profile admits on native.
@immutable
class NativeAdmittedOperation {
  const NativeAdmittedOperation({
    required this.catalogueOperationId,
    required this.offline,
    required this.effectfulProvider,
  });

  final String catalogueOperationId;

  /// True only when the profile carries exact offline evidence.
  final bool offline;

  /// Effectful provider operations (payment settlement) are never queued.
  final bool effectfulProvider;
}

/// Availability of one operation on this device right now.
enum NativeOperationState { absent, ready, needsConnection, locked }

/// Status shown for an admitted operation in the Offline section.
enum OfflineEntryStatus { ready, queued, needsAttention, needsConnection }

@immutable
class NativeOfflineBoundary {
  const NativeOfflineBoundary({
    required this.profileId,
    required this.operations,
    this.envelopes = const <OfflineEnvelope>[],
  });

  /// Native is not part of FIRST_SCHOOL_PORTAL_V1: nothing is admitted.
  static const firstSchoolPortalV1 = NativeOfflineBoundary(
    profileId: 'FIRST_SCHOOL_PORTAL_V1',
    operations: <NativeAdmittedOperation>[],
  );

  final String profileId;
  final List<NativeAdmittedOperation> operations;

  /// Offline envelopes the profile carries; only admitted ones count.
  final List<OfflineEnvelope> envelopes;

  NativeAdmittedOperation? _find(String operationId) {
    for (final op in operations) {
      if (op.catalogueOperationId == operationId) return op;
    }
    return null;
  }

  /// Admitted envelope naming [operationId], or null (explicit offline).
  OfflineEnvelope? envelopeFor(String operationId) =>
      admittedEnvelopeFor(envelopes, operationId);

  bool _offlineAdmitted(NativeAdmittedOperation op) =>
      op.offline &&
      !op.effectfulProvider &&
      envelopeFor(op.catalogueOperationId) != null;

  /// FR-003 / FR-004: unadmitted is absent online and offline; an admitted
  /// provider effect, or an operation outside an admitted offline envelope,
  /// needs a connection when offline. A revoked principal is locked.
  NativeOperationState stateOf(
    String operationId, {
    required bool online,
    bool revoked = false,
  }) {
    final op = _find(operationId);
    if (op == null) return NativeOperationState.absent;
    if (revoked) return NativeOperationState.locked;
    if (online) return NativeOperationState.ready;
    return _offlineAdmitted(op)
        ? NativeOperationState.ready
        : NativeOperationState.needsConnection;
  }

  /// Feature 39 FR-002: after disconnect only the envelope's named portion is
  /// local/pending; stale or revoked is locked; everything else is the
  /// explicit offline state.
  OfflineAvailability availabilityOffline(
    String operationId, {
    required DateTime now,
    required DateTime preloadedAt,
    required bool revoked,
  }) {
    final op = _find(operationId);
    if (op == null || op.effectfulProvider || !op.offline) {
      return OfflineAvailability.explicitOffline;
    }
    return availabilityAfterDisconnect(
      envelopeFor(operationId),
      operationId,
      now: now,
      preloadedAt: preloadedAt,
      revoked: revoked,
    );
  }

  /// Device-loss RPO wording for [operationId]'s envelope, when admitted.
  String? deviceLossRpoFor(String operationId) =>
      envelopeFor(operationId)?.deviceLossRpoStatement;

  /// FR-003 / FR-005: only an admitted operation inside an admitted offline
  /// envelope may queue a record. A settlement is never queued as done.
  bool mayQueue(String operationId) {
    final op = _find(operationId);
    return op != null && _offlineAdmitted(op);
  }

  /// SC-004: offline-enabled operations equal the admitted offline set.
  List<String> offlineOperationIds() {
    final ids = [
      for (final op in operations)
        if (_offlineAdmitted(op)) op.catalogueOperationId,
    ]..sort();
    return ids;
  }

  /// Offline-section status for an admitted operation; null when absent.
  OfflineEntryStatus? entryStatus(
    String operationId, {
    required bool online,
    int queued = 0,
    int attention = 0,
  }) {
    final state = stateOf(operationId, online: online);
    if (state == NativeOperationState.absent) return null;
    if (state == NativeOperationState.locked) {
      return OfflineEntryStatus.needsAttention;
    }
    if (attention > 0) return OfflineEntryStatus.needsAttention;
    if (state == NativeOperationState.needsConnection) {
      return OfflineEntryStatus.needsConnection;
    }
    return queued > 0 ? OfflineEntryStatus.queued : OfflineEntryStatus.ready;
  }
}

/// The active boundary. Overridden only by a signed release profile; never by
/// install, role or build flag.
final nativeOfflineBoundaryProvider = Provider<NativeOfflineBoundary>(
  (ref) => admittedOfflineBoundary(), // feature 39: admitted envelopes only
);

/// Availability of one operation, combining the boundary with connectivity.
final nativeOperationStateProvider =
    Provider.family<NativeOperationState, String>((ref, operationId) {
      final online = ref.watch(isOnlineProvider);
      return ref
          .watch(nativeOfflineBoundaryProvider)
          .stateOf(operationId, online: online);
    });
