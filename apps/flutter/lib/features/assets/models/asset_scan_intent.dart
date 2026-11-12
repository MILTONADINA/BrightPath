/// FR-013 typed offline scan intent and its per-item server result.
///
/// The intent carries principal, tenant, school, asset-or-item identity, base
/// version, device sequence, unit/quantity and capture time. Tenant and school
/// stay on the device to bind ownership; the wire item never carries
/// `tenant_id`, a token or any credential (the server derives scope from the
/// session and rejects those keys with ASSET.SCAN.PAYLOAD_FORBIDDEN).
library;

/// The only schema version the server accepts today
/// (`SUPPORTED_SCAN_SCHEMA_VERSIONS` in asj-scan-intents.helper.ts).
const int assetScanSchemaVersion = 1;

/// Server quantity grammar (`QUANTITY_PATTERN` in asj-common.dto.ts).
final RegExp assetQuantityPattern = RegExp(
  r'^(?:0|[1-9]\d{0,11})(?:\.\d{1,6})?$',
);

class AssetScanIntent {
  const AssetScanIntent({
    required this.principalId,
    required this.tenantId,
    required this.organizationId,
    required this.deviceId,
    required this.deviceSequence,
    required this.identityHint,
    required this.baseVersion,
    required this.quantity,
    required this.unit,
    required this.capturedAt,
    this.assetId,
  });

  final String principalId;
  final String tenantId;
  final String organizationId;
  final String deviceId;
  final int deviceSequence;
  final String? assetId;

  /// Barcode, tag or typed code: an identity hint only, never custody proof.
  final String identityHint;

  /// Custody version seen at capture.
  final int baseVersion;
  final String quantity;
  final String unit;
  final DateTime capturedAt;

  /// The exact allowlisted wire item for `AssetJourneyScanItemDto`.
  Map<String, Object> toWireItem() => <String, Object>{
    'schemaVersion': assetScanSchemaVersion,
    'principalId': principalId,
    'deviceId': deviceId,
    'deviceSequence': deviceSequence,
    if (assetId != null) 'assetId': assetId!,
    'identityHint': identityHint,
    'baseVersion': baseVersion,
    'quantity': quantity,
    'unit': unit,
    'capturedAt': capturedAt.toUtc().toIso8601String(),
  };
}

/// Per-item outcome. `unknown` covers a code this build does not know; it is
/// shown as not applied, never as success.
enum AssetScanResultCode {
  applied('APPLIED', 'Applied'),
  duplicate('DUPLICATE', 'Already received - no change'),
  conflict('CONFLICT', 'Conflict - not applied'),
  staleCustody('STALE_CUSTODY', 'Custody changed - not applied'),
  unsupportedVersion('UNSUPPORTED_VERSION', 'App update needed - not applied'),
  unknown('UNKNOWN', 'Not applied - unrecognised result');

  const AssetScanResultCode(this.wire, this.label);

  final String wire;
  final String label;

  static AssetScanResultCode parse(Object? value) {
    for (final code in values) {
      if (code != unknown && code.wire == value) return code;
    }
    return unknown;
  }
}

class AssetScanItemResult {
  const AssetScanItemResult({
    required this.deviceSequence,
    required this.code,
    this.reason,
    this.currentVersion,
  });

  final int deviceSequence;
  final AssetScanResultCode code;
  final String? reason;
  final int? currentVersion;

  /// Parses one `results[]` entry; returns null for a malformed entry so it
  /// can never be read as applied.
  static AssetScanItemResult? fromJson(Object? json) {
    if (json is! Map) return null;
    final seq = json['deviceSequence'];
    if (seq is! int) return null;
    final reason = json['reason'];
    final version = json['currentVersion'];
    return AssetScanItemResult(
      deviceSequence: seq,
      code: AssetScanResultCode.parse(json['result']),
      reason: reason is String ? reason : null,
      currentVersion: version is int ? version : null,
    );
  }
}
