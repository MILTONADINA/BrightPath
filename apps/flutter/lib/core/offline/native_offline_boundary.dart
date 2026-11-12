import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'connectivity_monitor.dart';

/// Native offline boundary (feature 27 FR-003, FR-004, US-27.4;
/// BP-NATIVE-OFFLINE-BOUNDARY-001).
///
/// Offline support activates per named operation only after release admission
/// with exact profile evidence. Installing the app enables nothing: the
/// admitted set comes only from the release profile. FIRST_SCHOOL_PORTAL_V1
/// does not include the native apps (profile section 4), so it admits no
/// operation and every gated entry is absent online and offline.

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
enum NativeOperationState { absent, ready, needsConnection }

/// Status shown for an admitted operation in the Offline section.
enum OfflineEntryStatus { ready, queued, needsAttention, needsConnection }

@immutable
class NativeOfflineBoundary {
  const NativeOfflineBoundary({
    required this.profileId,
    required this.operations,
  });

  /// Native is not part of FIRST_SCHOOL_PORTAL_V1: nothing is admitted.
  static const firstSchoolPortalV1 = NativeOfflineBoundary(
    profileId: 'FIRST_SCHOOL_PORTAL_V1',
    operations: <NativeAdmittedOperation>[],
  );

  final String profileId;
  final List<NativeAdmittedOperation> operations;

  NativeAdmittedOperation? _find(String operationId) {
    for (final op in operations) {
      if (op.catalogueOperationId == operationId) return op;
    }
    return null;
  }

  /// FR-003 / FR-004: unadmitted is absent online and offline; an admitted
  /// provider effect or an operation without offline evidence needs a
  /// connection when offline.
  NativeOperationState stateOf(String operationId, {required bool online}) {
    final op = _find(operationId);
    if (op == null) return NativeOperationState.absent;
    if (online) return NativeOperationState.ready;
    return op.offline && !op.effectfulProvider
        ? NativeOperationState.ready
        : NativeOperationState.needsConnection;
  }

  /// FR-003 / FR-005: only an admitted, offline-proven, non-provider
  /// operation may queue a record. A settlement is never queued as done.
  bool mayQueue(String operationId) {
    final op = _find(operationId);
    return op != null && op.offline && !op.effectfulProvider;
  }

  /// SC-004: offline-enabled operations equal the admitted offline set.
  List<String> offlineOperationIds() {
    final ids = [
      for (final op in operations)
        if (op.offline && !op.effectfulProvider) op.catalogueOperationId,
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
  (ref) => NativeOfflineBoundary.firstSchoolPortalV1,
);

/// Availability of one operation, combining the boundary with connectivity.
final nativeOperationStateProvider =
    Provider.family<NativeOperationState, String>((ref, operationId) {
      final online = ref.watch(isOnlineProvider);
      return ref
          .watch(nativeOfflineBoundaryProvider)
          .stateOf(operationId, online: online);
    });

/// Renders [child] only when [operationId] is ready. An unadmitted operation
/// shows the unavailable notice; an admitted one that needs a connection says
/// so and never says "saved".
class NativeOperationGate extends ConsumerWidget {
  const NativeOperationGate({
    super.key,
    required this.operationId,
    required this.child,
  });

  final String operationId;
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(nativeOperationStateProvider(operationId));
    if (state == NativeOperationState.ready) return child;
    final message = state == NativeOperationState.needsConnection
        ? 'Needs a connection to finish.'
        : 'This is not available in this release.';
    return Scaffold(
      appBar: AppBar(),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Semantics(
            liveRegion: true,
            child: Text(
              message,
              key: Key('native-operation-gate-${state.name}'),
              textAlign: TextAlign.center,
            ),
          ),
        ),
      ),
    );
  }
}
