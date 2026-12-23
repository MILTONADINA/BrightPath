// FR-010 (BP-SECURITY-ROUND-001): an observation is recorded against an
// assigned round with its capture provenance: device-captured time, sync time,
// whether a location fix was present and whether it arrived late.

import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/security/data/observation_operation.dart';
import 'package:brightpath/features/security/models/round_view.dart';
import 'package:brightpath/features/security/screens/observation_save_service.dart';
import 'package:brightpath/features/security/widgets/provenance_chips.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

const _roundId = '11111111-1111-4111-8111-111111111111';

void main() {
  test('the record captures device time and location_present', () async {
    final queued = <SyncOperation>[];
    final device = DateTime.utc(2026, 11, 12, 5, 45, 10);
    await ObservationSaveService.withDeps(
      // Reads the kept record; production does not keep an observation.
      keeps: (_) => true,
      send: (_) async => ObservationSyncOutcome.recorded,
      isOnline: () => false,
      enqueue: (op) async => queued.add(op),
      complete: (_) async {},
      tenantId: () => 'tenant-1',
      userId: () => 'user-1',
    ).record(
      roundId: _roundId,
      checkpoint: 'Gate A',
      status: 'issue',
      locationPresent: false,
      now: () => device,
    );
    final body = SecurityObservationOperation.decode(queued.single).body;
    expect(body['captured_at'], device.toIso8601String());
    expect(body['location_present'], isFalse);
    expect(body['status'], 'issue');
    // tenant_id and officer_id are server-derived and never sent.
    expect(body.containsKey('tenant_id'), isFalse);
    expect(body.containsKey('officer_id'), isFalse);
  });

  test('server provenance parses and maps to labelled chips', () {
    final o = RoundObservation.fromJson(const {
      'id': 'obs-1',
      'round_id': _roundId,
      'checkpoint': 'Gate A',
      'captured_at': '2026-11-11T21:00:00.000Z',
      'synced_at': '2026-11-12T07:00:00.000Z',
      'location_present': false,
      'late': true,
      'status': 'clear',
    });
    expect(o.syncedAt, isNotNull);
    expect(provenanceLabels(o), [
      ProvenanceCopy.noLocation,
      ProvenanceCopy.late,
    ]);
  });

  testWidgets('chips show icon and text, never colour alone', (tester) async {
    final o = RoundObservation(
      id: 'obs-2',
      roundId: _roundId,
      checkpoint: 'Gate B',
      capturedAt: DateTime.utc(2026, 11, 12),
      locationPresent: false,
      late: false,
      status: 'clear',
      capturedOffline: true,
    );
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: ProvenanceChips(observation: o)),
      ),
    );
    expect(find.text(ProvenanceCopy.capturedOffline), findsOneWidget);
    expect(find.text(ProvenanceCopy.noLocation), findsOneWidget);
    expect(find.byIcon(Icons.cloud_off_outlined), findsOneWidget);
    expect(find.byIcon(Icons.location_off_outlined), findsOneWidget);
  });
}
