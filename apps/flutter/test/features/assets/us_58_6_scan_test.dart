// US-58.6 / FR-013 / FR-014 (BP-BLUEPRINT-0765-AC-001): the native scanner
// captures typed, bounded, allowlisted intents, shows offline captures as not
// yet applied, offers manual entry with >= 48 dp targets, announces results,
// and makes no request while the release profile has not admitted it.
import 'package:brightpath/features/assets/data/asset_custody_snapshot.dart';
import 'package:brightpath/features/assets/data/asset_journeys_repository.dart';
import 'package:brightpath/features/assets/data/asset_scan_batch_bounds.dart';
import 'package:brightpath/features/assets/domain/asset_release_admission.dart';
import 'package:brightpath/features/assets/models/asset_scan_intent.dart';
import 'package:brightpath/features/assets/screens/asset_scan_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'asset_test_fakes.dart';

final _snapshot = MapAssetCustodySnapshot({
  'BP-0001': const KnownAssetCustody(
    assetId: knownAssetId,
    custodyVersion: 7,
    unit: 'each',
  ),
});

Future<FakeAssetJourneysRepository> _pump(
  WidgetTester tester, {
  bool admitted = true,
  bool online = true,
}) async {
  final repo = FakeAssetJourneysRepository();
  await tester.pumpWidget(
    assetTestApp(
      child: const AssetScanScreen(),
      repository: repo,
      operation: AssetNativeOperation.scanIntents,
      admitted: admitted,
      online: online,
      snapshot: _snapshot,
    ),
  );
  await tester.pumpAndSettle();
  return repo;
}

Future<void> _enter(WidgetTester tester, String code) async {
  await tester.enterText(find.byKey(const Key('asset-scan-code-field')), code);
  await tester.tap(find.byKey(const Key('asset-scan-add-button')));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('disabled by default: unavailable state, no request', (
    tester,
  ) async {
    final repo = await _pump(tester, admitted: false);
    expect(find.text(assetNotAvailableTitle), findsOneWidget);
    expect(find.byKey(const Key('asset-scan-code-field')), findsNothing);
    expect(repo.scanCalls, isEmpty);
  });

  testWidgets('offline capture shows not-yet-applied and sends nothing', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final repo = await _pump(tester, online: false);
    expect(find.bySemanticsLabel(RegExp('^Offline\\.')), findsOneWidget);
    await _enter(tester, 'BP-0001');
    expect(find.text(assetNotYetApplied), findsWidgets);
    expect(
      find.semantics.byLabel(RegExp('^BP-0001\\. $assetNotYetApplied')),
      findsOneWidget,
    );
    final send = tester.widget<ButtonStyleButton>(
      find.byKey(const Key('asset-scan-send-button')),
    );
    expect(send.onPressed, isNull);
    expect(repo.scanCalls, isEmpty);
    semantics.dispose();
  });

  testWidgets('manual entry sends one typed intent with no secret or tenant', (
    tester,
  ) async {
    final repo = await _pump(tester);
    await _enter(tester, 'BP-0001');
    await tester.tap(find.byKey(const Key('asset-scan-send-button')));
    await tester.pumpAndSettle();
    expect(repo.scanCalls, hasLength(1));
    final call = repo.scanCalls.single;
    expect(call['organizationId'], testScope.organizationId);
    final item = (call['items'] as List).single as Map<String, Object>;
    expect(item.keys.toSet(), {
      'schemaVersion',
      'principalId',
      'deviceId',
      'deviceSequence',
      'assetId',
      'identityHint',
      'baseVersion',
      'quantity',
      'unit',
      'capturedAt',
    });
    expect(item['principalId'], testScope.principalId);
    expect(item['assetId'], knownAssetId);
    expect(item['baseVersion'], 7);
    expect(item['quantity'], '1');
    expect(item['unit'], 'each');
    expect(item['capturedAt'], '2026-11-12T08:30:00.000Z');
    for (final key in assetScanForbiddenKeys) {
      expect(item.containsKey(key), isFalse, reason: key);
    }
  });

  testWidgets('unknown identity is held as a hint and never sent', (
    tester,
  ) async {
    final repo = await _pump(tester);
    await _enter(tester, 'UNKNOWN-99');
    // The live-region announcement and the per-item state both say it, once.
    expect(
      tester.widget<Text>(find.byKey(const Key('asset-scan-announcement'))).data,
      'Captured UNKNOWN-99. Unknown on this device - not sent.',
    );
    expect(
      find.text(
        'Unknown on this device - not sent. Ask the asset officer to check '
        'this code.',
      ),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const Key('asset-scan-send-button')));
    await tester.pumpAndSettle();
    expect(repo.scanCalls, isEmpty);
  });

  testWidgets('per-item results are shown and announced', (tester) async {
    final semantics = tester.ensureSemantics();
    final repo = await _pump(tester);
    repo.scanOutcomes = [
      const AssetScanSubmitted([
        AssetScanItemResult(
          deviceSequence: 0,
          code: AssetScanResultCode.staleCustody,
          currentVersion: 8,
        ),
      ]),
    ];
    await _enter(tester, 'BP-0001');
    await tester.tap(find.byKey(const Key('asset-scan-send-button')));
    await tester.pumpAndSettle();
    expect(find.text('Custody changed - not applied'), findsOneWidget);
    final live = tester.getSemantics(
      find.byKey(const Key('asset-scan-announcement')),
    );
    expect(live.label, contains('0 of 1 applied'));
    semantics.dispose();
  });

  testWidgets('lost response resend reuses the idempotency key', (
    tester,
  ) async {
    final repo = await _pump(tester);
    repo.scanOutcomes = [const AssetScanIndeterminate()];
    await _enter(tester, 'BP-0001');
    await tester.tap(find.byKey(const Key('asset-scan-send-button')));
    await tester.pumpAndSettle();
    expect(find.text(assetNotYetApplied), findsWidgets);
    await tester.tap(find.byKey(const Key('asset-scan-send-button')));
    await tester.pumpAndSettle();
    expect(repo.scanCalls, hasLength(2));
    expect(
      repo.scanCalls[0]['idempotencyKey'],
      repo.scanCalls[1]['idempotencyKey'],
    );
  });

  testWidgets('targets are at least 48 dp', (tester) async {
    await _pump(tester);
    expect(
      tester.getSize(find.byKey(const Key('asset-scan-add-button'))).height,
      greaterThanOrEqualTo(48),
    );
    expect(
      tester.getSize(find.byKey(const Key('asset-scan-send-button'))).height,
      greaterThanOrEqualTo(48),
    );
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
  });

  test('batch bounds refuse more than 100 items before any request', () {
    final intents = List.generate(
      101,
      (i) => AssetScanIntent(
        principalId: testScope.principalId,
        tenantId: testScope.tenantId,
        organizationId: testScope.organizationId,
        deviceId: 'd',
        deviceSequence: i,
        identityHint: 'BP-$i',
        baseVersion: 1,
        quantity: '1',
        unit: 'each',
        capturedAt: DateTime.utc(2026),
      ),
    );
    expect(
      () => buildAssetScanBatchBody(testScope.organizationId, intents),
      throwsA(isA<AssetScanBatchTooLarge>()),
    );
  });
}
