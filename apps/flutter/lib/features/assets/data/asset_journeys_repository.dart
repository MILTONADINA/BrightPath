import '../models/asset_handover_ack.dart';
import '../models/asset_scan_intent.dart';

/// Result of submitting one scan batch.
sealed class AssetScanSubmitOutcome {
  const AssetScanSubmitOutcome();
}

/// The server answered with one typed result per item.
class AssetScanSubmitted extends AssetScanSubmitOutcome {
  const AssetScanSubmitted(this.results);

  final List<AssetScanItemResult> results;
}

/// No response arrived (timeout, dropped connection). Captures stay with
/// their device sequences so a resend is reconciled as DUPLICATE.
class AssetScanIndeterminate extends AssetScanSubmitOutcome {
  const AssetScanIndeterminate();
}

/// The server refused the whole batch (disabled operation, bounds, scope).
/// Nothing was applied.
class AssetScanRefused extends AssetScanSubmitOutcome {
  const AssetScanRefused(this.code);

  final String? code;

  bool get isDisabled => isAssetOperationDisabledCode(code);
}

/// Disabled-operation codes (feature conventions: today
/// RELEASE_AUTHORITY_UNAVAILABLE from ReleaseAdmissionGuard; target
/// RELEASE.OPERATION.DISABLED / RELEASE.AUTHORITY.UNAVAILABLE, O-53-4).
bool isAssetOperationDisabledCode(String? code) =>
    code == 'RELEASE.OPERATION.DISABLED' ||
    code == 'RELEASE.AUTHORITY.UNAVAILABLE' ||
    code == 'RELEASE_AUTHORITY_UNAVAILABLE';

/// Typed access to the two Feature 58 native operations over the existing
/// authenticated NestJS transport. The generated mobile SDK does not yet carry
/// these operations; when it does, an implementation backed by it replaces
/// [AssetJourneysApi] without changing callers.
abstract interface class AssetJourneysRepository {
  /// `POST /assets/scan-intents` with a bounded, allowlisted batch.
  Future<AssetScanSubmitOutcome> submitScanBatch({
    required String organizationId,
    required List<AssetScanIntent> intents,
    required String idempotencyKey,
  });

  /// `POST /assets/handovers/:id/acknowledgement`. [intentId] must be the
  /// same value on every retry of one acknowledgement.
  Future<HandoverAckOutcome> acknowledgeHandover({
    required String handoverId,
    required String organizationId,
    required String intentId,
  });
}
