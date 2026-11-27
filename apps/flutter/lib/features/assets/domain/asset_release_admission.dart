import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Feature 58 native operations this app can drive. The ids match the
/// backend `AssetJourneyOperation` catalogue ids so a release profile can
/// admit each one separately.
enum AssetNativeOperation {
  /// `POST /assets/scan-intents` (FR-013, US-58.6).
  scanIntents('asset.scan.intents'),

  /// `POST /assets/handovers/:id/acknowledgement` (FR-003, US-58.2).
  handoverAcknowledge('asset.handover.acknowledge');

  const AssetNativeOperation(this.catalogueId);

  final String catalogueId;
}

/// Deny-by-default admission for the native asset screens.
///
/// The native release profile has not admitted asset scanning or handover
/// acknowledgement (OWNER-GRANT-001 and the native profile are undecided), so
/// every operation is disabled. A disabled operation renders the
/// "not available in this release" state and the screens make no request.
/// Only a signed release profile may replace this provider; there is no
/// build flag, environment variable or debug toggle that enables it.
final assetOperationAdmittedProvider =
    Provider.family<bool, AssetNativeOperation>((ref, operation) => false);

/// Copy shown for a disabled operation. Kept here so screens and tests agree.
const String assetNotAvailableTitle = 'Not available in this release';
const String assetNotAvailableBody =
    'Asset scanning and handover acknowledgement are not enabled for your '
    'school in this version of the app. Nothing has been sent.';

/// Copy for a capture that has not reached the server (spec Screen
/// Requirements, native offline state).
const String assetNotYetApplied =
    'Not yet applied - will be checked against current custody';
