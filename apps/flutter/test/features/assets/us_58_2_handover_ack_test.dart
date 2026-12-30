// US-58.2 (BP-BLUEPRINT-0758-AC-001), native recipient half: one
// "Acknowledge" action, explicit offline message, the same handover intent
// reused after a lost acknowledgement, >= 48 dp target, announced status,
// and no request while the release profile has not admitted the operation.
import 'package:brightpath/features/assets/data/asset_journeys_api.dart';
import 'package:brightpath/features/assets/domain/asset_release_admission.dart';
import 'package:brightpath/features/assets/models/asset_handover_ack.dart';
import 'package:brightpath/features/assets/screens/handover_ack_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'asset_test_fakes.dart';

const _handoverId = '55555555-5555-4555-8555-555555555555';

Future<FakeAssetJourneysRepository> _pump(
  WidgetTester tester, {
  bool admitted = true,
  bool online = true,
}) async {
  final repo = FakeAssetJourneysRepository();
  await tester.pumpWidget(
    assetTestApp(
      child: const HandoverAckScreen(handoverId: _handoverId),
      repository: repo,
      operation: AssetNativeOperation.handoverAcknowledge,
      admitted: admitted,
      online: online,
    ),
  );
  await tester.pumpAndSettle();
  return repo;
}

final _button = find.byKey(const Key('handover-ack-button'));

void main() {
  testWidgets('disabled by default: unavailable state, no request', (
    tester,
  ) async {
    final repo = await _pump(tester, admitted: false);
    expect(find.text(assetNotAvailableTitle), findsOneWidget);
    expect(_button, findsNothing);
    expect(repo.ackCalls, isEmpty);
  });

  testWidgets('exactly one action, labelled Acknowledge, at least 48 dp', (
    tester,
  ) async {
    await _pump(tester);
    expect(find.byType(FilledButton), findsOneWidget);
    expect(find.text('Acknowledge'), findsOneWidget);
    expect(tester.getSize(_button).height, greaterThanOrEqualTo(48));
    await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
    await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
  });

  testWidgets('offline shows an explicit message and sends nothing', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final repo = await _pump(tester, online: false);
    expect(find.bySemanticsLabel(RegExp('^Offline\\.')), findsOneWidget);
    expect(find.textContaining('not saved for later'), findsOneWidget);
    expect(tester.widget<FilledButton>(_button).onPressed, isNull);
    await tester.tap(_button, warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(repo.ackCalls, isEmpty);
    semantics.dispose();
  });

  testWidgets('acknowledges and announces the result', (tester) async {
    final semantics = tester.ensureSemantics();
    final repo = await _pump(tester);
    await tester.tap(_button);
    await tester.pumpAndSettle();
    expect(repo.ackCalls.single['handoverId'], _handoverId);
    expect(repo.ackCalls.single['organizationId'], testScope.organizationId);
    final live = tester.getSemantics(
      find.byKey(const Key('handover-ack-status')),
    );
    expect(live.label, 'Acknowledged');
    expect(tester.widget<FilledButton>(_button).onPressed, isNull);
    semantics.dispose();
  });

  testWidgets('lost acknowledgement retries with the same intent id', (
    tester,
  ) async {
    final repo = await _pump(tester);
    repo.ackOutcomes = [
      const HandoverAckOutcome(HandoverAckStatus.indeterminate),
      const HandoverAckOutcome(HandoverAckStatus.acknowledged),
    ];
    await tester.tap(_button);
    await tester.pumpAndSettle();
    expect(find.textContaining('cannot be counted twice'), findsOneWidget);
    await tester.tap(_button);
    await tester.pumpAndSettle();
    expect(repo.ackCalls, hasLength(2));
    expect(repo.ackCalls[0]['intentId'], repo.ackCalls[1]['intentId']);
    expect(find.text('Acknowledged'), findsOneWidget);
  });

  testWidgets('expired handover is terminal on this screen', (tester) async {
    final repo = await _pump(tester);
    repo.ackOutcomes = [
      const HandoverAckOutcome(
        HandoverAckStatus.expired,
        code: 'ASSET.HANDOVER.EXPIRED',
      ),
    ];
    await tester.tap(_button);
    await tester.pumpAndSettle();
    expect(find.textContaining('Expired'), findsOneWidget);
    expect(tester.widget<FilledButton>(_button).onPressed, isNull);
  });

  test('server codes map by code, never by status', () {
    expect(
      handoverStatusForCode('ASSET.HANDOVER.CONFLICT'),
      HandoverAckStatus.conflict,
    );
    expect(
      handoverStatusForCode('ASSET.HANDOVER.NOT_RECIPIENT'),
      HandoverAckStatus.notRecipient,
    );
    expect(
      handoverStatusForCode('RELEASE.OPERATION.DISABLED'),
      HandoverAckStatus.disabled,
    );
    expect(
      handoverStatusForCode('RELEASE_AUTHORITY_UNAVAILABLE'),
      HandoverAckStatus.disabled,
    );
    expect(handoverStatusForCode(null), HandoverAckStatus.failed);
  });
}
