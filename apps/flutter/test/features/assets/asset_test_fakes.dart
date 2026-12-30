import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/features/assets/data/asset_custody_snapshot.dart';
import 'package:brightpath/features/assets/data/asset_journeys_repository.dart';
import 'package:brightpath/features/assets/domain/asset_release_admission.dart';
import 'package:brightpath/features/assets/models/asset_handover_ack.dart';
import 'package:brightpath/features/assets/models/asset_scan_intent.dart';
import 'package:brightpath/features/assets/providers/asset_providers.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

const testScope = AssetActorScope(
  principalId: '11111111-1111-4111-8111-111111111111',
  tenantId: '22222222-2222-4222-8222-222222222222',
  organizationId: '33333333-3333-4333-8333-333333333333',
);

const knownAssetId = '44444444-4444-4444-8444-444444444444';

/// Records every repository call; answers with scripted outcomes.
class FakeAssetJourneysRepository implements AssetJourneysRepository {
  final List<Map<String, Object?>> scanCalls = [];
  final List<Map<String, String>> ackCalls = [];
  List<AssetScanSubmitOutcome> scanOutcomes = [];
  List<HandoverAckOutcome> ackOutcomes = [];

  @override
  Future<AssetScanSubmitOutcome> submitScanBatch({
    required String organizationId,
    required List<AssetScanIntent> intents,
    required String idempotencyKey,
  }) async {
    scanCalls.add({
      'organizationId': organizationId,
      'items': intents.map((i) => i.toWireItem()).toList(),
      'idempotencyKey': idempotencyKey,
    });
    if (scanOutcomes.isNotEmpty) return scanOutcomes.removeAt(0);
    return AssetScanSubmitted([
      for (final i in intents)
        AssetScanItemResult(
          deviceSequence: i.deviceSequence,
          code: AssetScanResultCode.applied,
        ),
    ]);
  }

  @override
  Future<HandoverAckOutcome> acknowledgeHandover({
    required String handoverId,
    required String organizationId,
    required String intentId,
  }) async {
    ackCalls.add({
      'handoverId': handoverId,
      'organizationId': organizationId,
      'intentId': intentId,
    });
    if (ackOutcomes.isNotEmpty) return ackOutcomes.removeAt(0);
    return const HandoverAckOutcome(HandoverAckStatus.acknowledged);
  }
}

/// Wraps [child] with every asset provider pinned. [admitted] defaults to the
/// production value (false) so a test must opt in to an enabled profile.
Widget assetTestApp({
  required Widget child,
  required FakeAssetJourneysRepository repository,
  required AssetNativeOperation operation,
  bool admitted = false,
  bool online = true,
  AssetActorScope? scope = testScope,
  AssetCustodySnapshot? snapshot,
}) {
  var n = 0;
  return ProviderScope(
    overrides: [
      assetOperationAdmittedProvider(operation).overrideWithValue(admitted),
      assetActorScopeProvider.overrideWithValue(scope),
      isOnlineProvider.overrideWithValue(online),
      assetJourneysRepositoryProvider.overrideWithValue(repository),
      assetCustodySnapshotProvider.overrideWithValue(
        snapshot ?? const EmptyAssetCustodySnapshot(),
      ),
      assetIdGeneratorProvider.overrideWithValue(
        () => '00000000-0000-4000-8000-${(n++).toString().padLeft(12, '0')}',
      ),
      assetScanDeviceIdProvider.overrideWithValue('device-test-1'),
      assetClockProvider.overrideWithValue(
        () => DateTime.utc(2026, 11, 12, 8, 30),
      ),
    ],
    child: MaterialApp(home: child),
  );
}
