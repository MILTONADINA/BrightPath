import 'package:flutter_riverpod/flutter_riverpod.dart';

/// One asset the device last saw from the server, with the custody version
/// a scan must carry as its base version (FR-013).
class KnownAssetCustody {
  const KnownAssetCustody({
    required this.assetId,
    required this.custodyVersion,
    required this.unit,
    this.label,
  });

  final String assetId;
  final int custodyVersion;
  final String unit;
  final String? label;
}

/// Read-only lookup of the device's last-known custody, keyed by barcode,
/// tag or asset code.
///
/// The durable, encrypted, owner-bound cache behind this lookup belongs to
/// the native offline features (25/27/28, FR-014); this feature does not
/// build one. Until that cache is admitted, the default lookup knows no
/// asset, so a capture without a known base version is held as an identity
/// hint and is never sent with an invented version.
abstract interface class AssetCustodySnapshot {
  KnownAssetCustody? lookup(String identityHint);
}

class EmptyAssetCustodySnapshot implements AssetCustodySnapshot {
  const EmptyAssetCustodySnapshot();

  @override
  KnownAssetCustody? lookup(String identityHint) => null;
}

/// In-memory snapshot used by a caller that already holds fresh server rows
/// (and by tests).
class MapAssetCustodySnapshot implements AssetCustodySnapshot {
  MapAssetCustodySnapshot(Map<String, KnownAssetCustody> entries)
    : _entries = Map.unmodifiable(entries);

  final Map<String, KnownAssetCustody> _entries;

  @override
  KnownAssetCustody? lookup(String identityHint) =>
      _entries[identityHint.trim()];
}

final assetCustodySnapshotProvider = Provider<AssetCustodySnapshot>(
  (ref) => const EmptyAssetCustodySnapshot(),
);
