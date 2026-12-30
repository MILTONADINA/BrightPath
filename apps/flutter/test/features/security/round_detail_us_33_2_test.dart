// US-33.2 (BP-SECURITY-ROUND-AC-001): the Round detail screen shows the
// checkpoint checklist with provenance, a semantics label on every checkpoint,
// and only "N of M checkpoints observed" from the server - never a local
// "complete".

import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/security/data/queued_observations.dart';
import 'package:brightpath/features/security/models/round_view.dart';
import 'package:brightpath/features/security/providers/round_providers.dart';
import 'package:brightpath/features/security/screens/round_detail_screen.dart';
import 'package:brightpath/features/security/widgets/manual_procedure_panel.dart';
import 'package:brightpath/features/security/widgets/provenance_chips.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

const _roundId = '11111111-1111-4111-8111-111111111111';

RoundView _server() => RoundView.fromJson({
  'round_id': _roundId,
  'window_start': '2026-11-12T05:00:00.000Z',
  'window_end': '2026-11-12T07:00:00.000Z',
  'required_checkpoints': ['Gate A', 'Gate B', 'Gate C'],
  'state': 'incomplete',
  'progress': '1 of 3 checkpoints observed',
  'observed': 1,
  'required': 3,
  'missing': ['Gate B', 'Gate C'],
  'observations': [
    {
      'id': 'obs-1',
      'round_id': _roundId,
      'checkpoint': 'Gate A',
      'captured_at': '2026-11-12T05:10:00.000Z',
      'synced_at': '2026-11-12T08:00:00.000Z',
      'location_present': false,
      'late': true,
      'status': 'clear',
    },
  ],
});

QueuedObservation _queued() => QueuedObservation(
  RoundObservation(
    id: 'q-1',
    roundId: _roundId,
    checkpoint: 'Gate B',
    capturedAt: DateTime.utc(2026, 11, 12, 5, 20),
    locationPresent: false,
    late: false,
    status: 'clear',
    capturedOffline: true,
  ),
  SyncStatus.pending,
);

Future<void> _pump(WidgetTester tester, {required bool online}) =>
    tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(online),
          roundViewProvider(_roundId).overrideWith((ref) async => _server()),
          queuedRoundObservationsProvider(_roundId)
              .overrideWithValue([_queued()]),
        ],
        child: const MaterialApp(home: RoundDetailScreen(roundId: _roundId)),
      ),
    );

void main() {
  testWidgets('shows the server progress and a provenance-labelled checklist', (
    tester,
  ) async {
    await _pump(tester, online: true);
    await tester.pumpAndSettle();
    expect(find.text('1 of 3 checkpoints observed'), findsOneWidget);
    expect(find.text('Gate A'), findsOneWidget);
    expect(find.text('Gate B'), findsOneWidget);
    expect(find.text('Gate C'), findsOneWidget);
    expect(find.text(ProvenanceCopy.late), findsOneWidget);
    expect(find.text(ProvenanceCopy.capturedOffline), findsOneWidget);
    expect(find.text(ProvenanceCopy.noLocation), findsNWidgets(2));
  });

  testWidgets('every checkpoint carries a semantics label', (tester) async {
    await _pump(tester, online: true);
    await tester.pumpAndSettle();
    for (final c in ['Gate A', 'Gate B', 'Gate C']) {
      expect(find.bySemanticsLabel(RegExp('^Checkpoint $c')), findsOneWidget);
    }
  });

  testWidgets('no text on the screen claims completion', (tester) async {
    await _pump(tester, online: false);
    await tester.pumpAndSettle();
    for (final w in tester.widgetList<Text>(find.byType(Text))) {
      expect(
        containsSecurityCompletionClaim(w.data ?? ''),
        isFalse,
        reason: w.data,
      );
    }
    expect(find.textContaining('saved on this device'), findsWidgets);
    expect(find.text(SecurityManualProcedureCopy.title), findsOneWidget);
  });

  testWidgets('the primary action is at least 48dp tall', (tester) async {
    await _pump(tester, online: true);
    await tester.pumpAndSettle();
    final size = tester.getSize(find.byType(FloatingActionButton));
    expect(size.height, greaterThanOrEqualTo(48));
  });
}
