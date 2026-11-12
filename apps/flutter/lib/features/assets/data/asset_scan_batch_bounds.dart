import 'dart:convert';

import '../models/asset_scan_intent.dart';

/// FR-013 batch bounds, mirrored from asj-scan-intents.helper.ts. The server
/// stays authoritative (413 with no partial effect); the client refuses first
/// so a too-large batch never leaves the device.
const int assetScanBatchMaxItems = 100;
const int assetScanBatchMaxBytes = 20 * 1024;

/// Keys the client must never put in a scan payload. Mirrors the server's
/// forbidden-key check so a defect here is caught before the request.
const Set<String> assetScanForbiddenKeys = <String>{
  'tenant_id',
  'tenantId',
  'token',
  'access_token',
  'refresh_token',
  'authorization',
  'password',
  'secret',
  'apiKey',
  'api_key',
  'audience',
};

class AssetScanBatchTooLarge implements Exception {
  const AssetScanBatchTooLarge(this.reason);

  final String reason;

  @override
  String toString() => 'AssetScanBatchTooLarge($reason)';
}

/// Builds the exact `AssetJourneyScanBatchDto` body, or throws
/// [AssetScanBatchTooLarge] when it breaks a bound.
Map<String, Object> buildAssetScanBatchBody(
  String organizationId,
  List<AssetScanIntent> intents,
) {
  if (intents.isEmpty) {
    throw const AssetScanBatchTooLarge('empty');
  }
  if (intents.length > assetScanBatchMaxItems) {
    throw const AssetScanBatchTooLarge('items');
  }
  for (final intent in intents) {
    if (intent.organizationId != organizationId) {
      // One batch is one school; mixing scopes is refused, not split.
      throw const AssetScanBatchTooLarge('scope');
    }
  }
  final body = <String, Object>{
    'organizationId': organizationId,
    'items': intents.map((i) => i.toWireItem()).toList(growable: false),
  };
  _assertNoForbiddenKeys(body);
  if (utf8.encode(jsonEncode(body)).length > assetScanBatchMaxBytes) {
    throw const AssetScanBatchTooLarge('bytes');
  }
  return body;
}

void _assertNoForbiddenKeys(Object? value) {
  if (value is Map) {
    for (final entry in value.entries) {
      if (assetScanForbiddenKeys.contains(entry.key)) {
        throw const AssetScanBatchTooLarge('forbidden-key');
      }
      _assertNoForbiddenKeys(entry.value);
    }
  } else if (value is List) {
    value.forEach(_assertNoForbiddenKeys);
  }
}
