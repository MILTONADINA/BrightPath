import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/features/transport/data/transport_copy.dart';
import 'package:brightpath/features/transport/screens/transport_incident_screen.dart';

import 'transport_test_fakes.dart';

Future<void> _report(WidgetTester tester) async {
  await tester.enterText(
    find.byKey(const Key('transport-incident-kind')),
    'breakdown',
  );
  await tester.pump();
  await tester.tap(find.byKey(const Key('transport-incident-submit')));
  await tester.pumpAndSettle();
}

void main() {
  group('BPA-TRANSPORT D4', () {
    testWidgets(
      'BP-TRANSPORT-INCIDENT-AC-001: report is not a finding; no automatic police contact; outage keeps physical process',
      (tester) async {
        // Recorded normally: a report, not a finding; the only call is the record.
        final api = FakeTransportApi()
          ..answers.add({
            'incident': {'recordKind': 'report', 'isFinding': false},
            'duplicate': false,
          });
        await tester.pumpWidget(
          transportHarness(
            const TransportIncidentScreen(tripId: tripA),
            api: api,
            outbox: FakeOutbox(),
          ),
        );
        await _report(tester);
        expect(
          find.byKey(const Key('transport-incident-recorded')),
          findsOneWidget,
        );
        expect(find.textContaining('not a finding'), findsWidgets);
        expect(api.sent, hasLength(1));
        expect(
          api.sent.single[offlineActionKey],
          transportIncidentOfflineAction,
        );
        expect(api.sent.single['location_present'], isFalse);

        // Recorded during an outage: held locally as pending with the physical
        // emergency process shown; nothing else is contacted.
        final down = FakeTransportApi();
        final outbox = FakeOutbox();
        // Unmount the first screen so its recorded state cannot leak in.
        await tester.pumpWidget(const SizedBox.shrink());
        await tester.pumpWidget(
          transportHarness(
            const TransportIncidentScreen(tripId: tripA),
            api: down,
            outbox: outbox,
            online: false,
          ),
        );
        await _report(tester);
        expect(
          find.byKey(const Key('transport-incident-pending')),
          findsOneWidget,
        );
        expect(find.text(TransportCopy.emergencyProcess), findsOneWidget);
        expect(down.sent, isEmpty);
        expect(outbox.ops.values.single.data['kind'], 'breakdown');
      },
    );
  });

  group('FR-010 / US-38.7 outage hold', () {
    testWidgets('an outage answer keeps the report pending on the device', (
      tester,
    ) async {
      final api = FakeTransportApi()
        ..answers.add(transportError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
      final outbox = FakeOutbox();
      await tester.pumpWidget(
        transportHarness(
          const TransportIncidentScreen(tripId: tripA),
          api: api,
          outbox: outbox,
        ),
      );
      await _report(tester);
      expect(
        find.byKey(const Key('transport-incident-pending')),
        findsOneWidget,
      );
      expect(outbox.ops, hasLength(1));
    });

    testWidgets('an invalid kind cannot be submitted', (tester) async {
      await tester.pumpWidget(
        transportHarness(
          const TransportIncidentScreen(tripId: tripA),
          api: FakeTransportApi(),
          outbox: FakeOutbox(),
        ),
      );
      await tester.enterText(
        find.byKey(const Key('transport-incident-kind')),
        'Bad Kind',
      );
      await tester.pump();
      final button = tester.widget<FilledButton>(
        find.byKey(const Key('transport-incident-submit')),
      );
      expect(button.onPressed, isNull);
    });
  });
}
