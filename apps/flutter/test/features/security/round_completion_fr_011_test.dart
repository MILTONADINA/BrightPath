// FR-011 (BP-SECURITY-ROUND-001): a round is completed only when the SERVER
// computes it. The device never derives completion from local rows; missing
// GPS, missing network or late sync leave it incomplete or flagged.

import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/security/data/queued_observations.dart';
import 'package:brightpath/features/security/models/round_view.dart';
import 'package:brightpath/features/security/screens/round_progress_header.dart';
import 'package:brightpath/features/security/widgets/checkpoint_tile.dart';
import 'package:brightpath/features/security/widgets/manual_procedure_panel.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Map<String, dynamic> _view({Object? state = 'incomplete'}) => {
  'round_id': 'r-1',
  'window_start': '2026-11-12T05:00:00.000Z',
  'window_end': '2026-11-12T07:00:00.000Z',
  'required_checkpoints': ['Gate A', 'Gate B', 'Gate C'],
  'state': state,
  'progress': '2 of 3 checkpoints observed',
  'observed': 2,
  'required': 3,
  'missing': ['Gate C'],
  'observations': <Object>[],
};

RoundObservation _local(String checkpoint) => RoundObservation(
  id: 'q-$checkpoint',
  roundId: 'r-1',
  checkpoint: checkpoint,
  capturedAt: DateTime.utc(2026, 11, 12, 6),
  locationPresent: false,
  late: false,
  status: 'clear',
  capturedOffline: true,
);

Widget _host(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  test('an unknown or missing server state is treated as incomplete', () {
    expect(
      RoundView.fromJson(_view(state: 'done')).state,
      RoundServerState.incomplete,
    );
    expect(
      RoundView.fromJson(_view(state: null)).state,
      RoundServerState.incomplete,
    );
  });

  test('queued observations for every checkpoint never read as complete', () {
    final queued = [
      for (final c in ['Gate A', 'Gate B', 'Gate C'])
        QueuedObservation(_local(c), SyncStatus.pending),
    ];
    for (final c in ['Gate A', 'Gate B', 'Gate C']) {
      final state = checkpointState(c, const [], queued);
      expect(state.display, CheckpointDisplay.queued);
    }
    for (final text in checkpointDisplayText.values) {
      expect(containsSecurityCompletionClaim(text), isFalse, reason: text);
    }
  });

  testWidgets('online: shows only the server progress text and state', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        RoundProgressHeader(
          view: RoundView.fromJson(_view()),
          loading: false,
          outage: false,
          pendingCount: 0,
        ),
      ),
    );
    expect(find.text('2 of 3 checkpoints observed'), findsOneWidget);
    expect(
      find.text(RoundProgressCopy.state(RoundServerState.incomplete)),
      findsOneWidget,
    );
  });

  testWidgets('outage: no state is claimed, only the last server count', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        RoundProgressHeader(
          view: RoundView.fromJson(_view(state: 'completed')),
          loading: false,
          outage: true,
          pendingCount: 1,
        ),
      ),
    );
    expect(find.textContaining('Server state'), findsNothing);
    expect(
      find.text('Last server count: 2 of 3 checkpoints observed'),
      findsOneWidget,
    );
  });

  testWidgets('no server view: no local progress or completion is invented', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        const RoundProgressHeader(
          view: null,
          loading: false,
          outage: true,
          pendingCount: 3,
        ),
      ),
    );
    expect(find.text(RoundProgressCopy.unavailable), findsOneWidget);
    expect(find.textContaining('of 3'), findsNothing);
    for (final w in tester.widgetList<Text>(find.byType(Text))) {
      expect(containsSecurityCompletionClaim(w.data ?? ''), isFalse);
    }
  });

  test('every server-state label passes the completion copy gate', () {
    for (final s in RoundServerState.values) {
      expect(
        containsSecurityCompletionClaim(RoundProgressCopy.state(s)),
        isFalse,
      );
    }
    expect(
      containsSecurityCompletionClaim(RoundProgressCopy.unavailable),
      isFalse,
    );
  });
}
