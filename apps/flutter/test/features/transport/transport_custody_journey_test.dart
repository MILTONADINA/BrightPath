import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/core/offline/sync_replay_actions.dart';
import 'package:brightpath/features/transport/data/transport_capture_service.dart';
import 'package:brightpath/features/transport/data/transport_copy.dart';
import 'package:brightpath/features/transport/data/transport_custody_payloads.dart';
import 'package:brightpath/features/transport/screens/transport_custody_screen.dart';

import 'transport_test_fakes.dart';

final _assurance = RegExp(
  r'\b(?:safe|safely|roadworthy|certified|guaranteed|fit)\b|\ball\s+(?:the\s+)?(?:(?:children|learners|students|kids)\s+)?aboard\b',
  caseSensitive: false,
);

Map<String, dynamic> _board(String eventId, String student) =>
    transportBoardingPayload(
      tripId: tripA,
      eventId: eventId,
      studentId: student,
      capturedAt: DateTime.utc(2026, 10, 12, 6, 40),
    );

void main() {
  group('BPA-TRANSPORT D4', () {
    test('BP-TRANSPORT-BOARD-AC-001: assignment is not boarding; duplicate, wrong-trip and stale authority reconcile', () async {
      final api = FakeTransportApi()
        ..answers.addAll([
          transportError(409, 'TRANSPORT.TRIP.WRONG'),
          {
            'duplicate': false,
            'headcountPrompt': TransportCopy.headcountPrompt,
          },
          {'duplicate': true, 'headcountPrompt': TransportCopy.headcountPrompt},
          transportError(409, 'TRANSPORT.AUTHORITY.STALE'),
        ]);
      final outbox = FakeOutbox();
      final svc = outbox.service(api);

      final wrong = await svc.capture(
        transportBoardingOfflineAction,
        'e1',
        _board('e1', studentOne),
      );
      final first = await svc.capture(
        transportBoardingOfflineAction,
        'e2',
        _board('e2', studentOne),
      );
      final dup = await svc.capture(
        transportBoardingOfflineAction,
        'e2',
        _board('e2', studentOne),
      );
      final stale = await svc.capture(
        transportBoardingOfflineAction,
        'e3',
        _board('e3', studentTwo),
      );

      expect(wrong.state, TransportCaptureState.refused);
      expect(wrong.code, 'TRANSPORT.TRIP.WRONG');
      expect(first.state, TransportCaptureState.recorded);
      expect(dup.duplicate, isTrue);
      expect(dup.message, TransportCopy.headcountPrompt);
      expect(stale.state, TransportCaptureState.refused);
      expect(stale.code, 'TRANSPORT.AUTHORITY.STALE');
      // Refusals leave nothing queued; the replayed id is one intent.
      expect(outbox.ops, isEmpty);
      expect(api.sent.where((b) => b['event_id'] == 'e2'), hasLength(2));
    });

    testWidgets(
      'BP-TRANSPORT-ALIGHT-AC-001: boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible',
      (tester) async {
        // A release needs a verified recipient; there is no phone path.
        expect(
          () => transportAlightingPayload(
            tripId: tripA,
            eventId: 'a1',
            studentId: studentOne,
            capturedAt: DateTime.utc(2026),
            outcome: 'confirmed',
            recipientRef: '',
          ),
          throwsArgumentError,
        );
        final uncertain = transportAlightingPayload(
          tripId: tripA,
          eventId: 'a2',
          studentId: studentOne,
          capturedAt: DateTime.utc(2026),
          outcome: 'uncertain',
        );
        expect(uncertain.containsKey('recipient_phone'), isFalse);
        expect(uncertain.containsKey('verification_ref'), isFalse);

        final api = FakeTransportApi()
          ..manifest = manifestJson([(studentOne, 'uncertain')]);
        await tester.pumpWidget(
          transportHarness(
            const TransportCustodyScreen(tripId: tripA),
            api: api,
            outbox: FakeOutbox(),
          ),
        );
        await tester.pumpAndSettle();
        // The uncertain handover stays visible and offers no new release.
        expect(find.text('Handover uncertain'), findsOneWidget);
        expect(find.text(TransportCopy.handoverUnconfirmed), findsWidgets);
        expect(find.text('Alight'), findsNothing);
      },
    );

    testWidgets(
      'BP-TRANSPORT-CHILD-CUSTODY-AC-001: custody changes only against current assignment and authority; outage shows manual procedure',
      (tester) async {
        final api = FakeTransportApi()
          ..manifestError = transportError(
            503,
            'TRANSPORT.OUTAGE.MANUAL_PROCEDURE',
          );
        await tester.pumpWidget(
          transportHarness(
            const TransportCustodyScreen(tripId: tripA),
            api: api,
            outbox: FakeOutbox(),
          ),
        );
        await tester.pumpAndSettle();
        expect(
          find.byKey(const Key('transport-manual-procedure')),
          findsOneWidget,
        );
        expect(find.text('Boarding recorded'), findsNothing);
        expect(find.text('Handover recorded'), findsNothing);
      },
    );
  });

  group('FR-006 headcount procedure stays in the UI', () {
    testWidgets(
      'manifest shows the headcount prompt and a count, never all aboard',
      (tester) async {
        final api = FakeTransportApi()
          ..manifest = manifestJson([
            (studentOne, 'boarded'),
            (studentTwo, 'assigned'),
          ]);
        await tester.pumpWidget(
          transportHarness(
            const TransportCustodyScreen(tripId: tripA),
            api: api,
            outbox: FakeOutbox(),
          ),
        );
        await tester.pumpAndSettle();
        expect(
          find.byKey(const Key('transport-headcount-banner')),
          findsOneWidget,
        );
        expect(find.text(TransportCopy.headcountPrompt), findsOneWidget);
        expect(find.text('1 of 2 learners recorded'), findsOneWidget);
        // Assignment is not boarding.
        expect(find.text('Assigned, not boarded'), findsOneWidget);
        final texts = tester
            .widgetList<Text>(find.byType(Text))
            .map((t) => t.data ?? '');
        expect(texts.any(_assurance.hasMatch), isFalse);
      },
    );
  });

  group('US-38.4 / FR-008 offline capture', () {
    test(
      'an offline boarding is saved on the device, never shown as recorded',
      () async {
        final api = FakeTransportApi();
        final outbox = FakeOutbox();
        final result = await outbox
            .service(api, online: false)
            .capture(
              transportBoardingOfflineAction,
              'e9',
              _board('e9', studentOne),
            );
        expect(result.state, TransportCaptureState.savedOnDevice);
        expect(result.message, contains(TransportCopy.savedOnDevice));
        expect(outbox.ops.values.single.data['event_id'], 'e9');
        expect(api.sent, isEmpty);
      },
    );

    test(
      'an outage answer keeps the capture queued with the manual procedure',
      () async {
        final api = FakeTransportApi()
          ..answers.add(transportError(429, 'TOO_MANY_REQUESTS'));
        final outbox = FakeOutbox();
        final result = await outbox
            .service(api)
            .capture(
              transportBoardingOfflineAction,
              'e8',
              _board('e8', studentOne),
            );
        expect(result.state, TransportCaptureState.savedOnDevice);
        expect(result.message, contains(TransportCopy.notConfirmedManual));
        expect(outbox.ops, hasLength(1));
      },
    );

    testWidgets(
      'offline, a queued learner reads saved on device and the procedure is pinned',
      (tester) async {
        await tester.pumpWidget(
          transportHarness(
            const TransportCustodyScreen(tripId: tripA),
            api: FakeTransportApi()
              ..manifest = manifestJson([
                (studentOne, 'assigned'),
                (studentTwo, 'boarded'),
              ]),
            outbox: FakeOutbox(),
            online: false,
            queued: [
              _board('e7', studentOne)
                ..[offlineActionKey] = transportBoardingOfflineAction,
            ],
          ),
        );
        await tester.pumpAndSettle();
        expect(
          find.byKey(const Key('transport-offline-banner')),
          findsOneWidget,
        );
        expect(find.text('Saved on this device'), findsOneWidget);
        expect(find.text('Not confirmed'), findsOneWidget);
        expect(find.text('Boarding recorded'), findsNothing);
        expect(
          find.byKey(const Key('transport-manual-procedure')),
          findsOneWidget,
        );
      },
    );
  });

  group('US-38.5 / US-38.6 release and replay', () {
    test('a verified release replays to the one prior transition; uncertain is reported', () async {
      final api = FakeTransportApi()
        ..answers.addAll([
          networkDown(),
          {'state': 'alighted', 'duplicate': true},
          {
            'state': 'uncertain',
            'duplicate': false,
            'message': TransportCopy.handoverUnconfirmed,
          },
        ]);
      final outbox = FakeOutbox();
      final svc = outbox.service(api);
      final body = transportAlightingPayload(
        tripId: tripA,
        eventId: 'r1',
        studentId: studentOne,
        capturedAt: DateTime.utc(2026),
        outcome: 'confirmed',
        recipientRef: 'R-1',
        verificationRef: 'ID-CHECK-1',
      );
      final lost = await svc.capture(
        transportAlightingOfflineAction,
        'r1',
        body,
      );
      final replay = await svc.capture(
        transportAlightingOfflineAction,
        'r1',
        body,
      );
      expect(lost.state, TransportCaptureState.savedOnDevice);
      expect(replay.duplicate, isTrue);
      expect(api.sent.map((b) => b['event_id']).toSet(), {'r1'});

      final unsure = await svc.capture(
        transportAlightingOfflineAction,
        'r2',
        transportAlightingPayload(
          tripId: tripA,
          eventId: 'r2',
          studentId: studentTwo,
          capturedAt: DateTime.utc(2026),
          outcome: 'uncertain',
        ),
      );
      expect(unsure.state, TransportCaptureState.uncertain);
      expect(unsure.message, TransportCopy.handoverUnconfirmed);
    });

    test('a revoked pickup authority is refused, not queued', () async {
      final api = FakeTransportApi()
        ..answers.add(transportError(403, 'TRANSPORT.HANDOVER.UNVERIFIED'));
      final outbox = FakeOutbox();
      final result = await outbox
          .service(api)
          .capture(
            transportAlightingOfflineAction,
            'r3',
            transportAlightingPayload(
              tripId: tripA,
              eventId: 'r3',
              studentId: studentOne,
              capturedAt: DateTime.utc(2026),
              outcome: 'confirmed',
              recipientRef: 'R-OLD',
              verificationRef: 'ID-2',
            ),
          );
      expect(result.state, TransportCaptureState.refused);
      expect(outbox.ops, isEmpty);
    });
  });
}
