// Widget tests for the security-log tile widgets:
//   - RoundTile: clear vs issue styling, status label subtitle, round-time
//     trailing, and the empty-checkpoint / null-status / null-time fallbacks
//   - IncidentTile: severity chip for every severity, subtitle joining
//     type • location, and the empty-title / empty-subtitle fallbacks
//   - SecurityEmptyState: icon + title + subtitle render

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/security/models/security_incident.dart';
import 'package:brightpath/features/security/models/security_round.dart';
import 'package:brightpath/features/security/screens/security_log_tiles.dart';

Widget _wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  group('RoundTile', () {
    testWidgets('renders a clear round with status label and time',
        (tester) async {
      const round = SecurityRound(
        id: 'round-1',
        checkpoint: 'Main Gate',
        status: 'clear',
        roundTime: '07:30',
      );
      await tester.pumpWidget(_wrap(const RoundTile(round: round)));

      expect(find.text('Main Gate'), findsOneWidget);
      expect(find.text('All clear'), findsOneWidget);
      expect(find.text('07:30'), findsOneWidget);
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
      expect(find.byIcon(Icons.warning), findsNothing);
    });

    testWidgets('renders an issue round with the warning icon', (tester) async {
      const round = SecurityRound(
        id: 'round-2',
        checkpoint: 'Perimeter Fence',
        status: 'issue',
        roundTime: '22:15',
      );
      await tester.pumpWidget(_wrap(const RoundTile(round: round)));

      expect(find.text('Perimeter Fence'), findsOneWidget);
      expect(find.text('Issue found'), findsOneWidget);
      expect(find.text('22:15'), findsOneWidget);
      expect(find.byIcon(Icons.warning), findsOneWidget);
      expect(find.byIcon(Icons.check_circle), findsNothing);
    });

    testWidgets(
        'falls back to "Checkpoint" and omits subtitle/trailing for '
        'an empty round', (tester) async {
      const round = SecurityRound(id: 'round-3', checkpoint: '');
      await tester.pumpWidget(_wrap(const RoundTile(round: round)));

      expect(find.text('Checkpoint'), findsOneWidget);
      final tile = tester.widget<ListTile>(find.byType(ListTile));
      expect(tile.subtitle, isNull);
      expect(tile.trailing, isNull);
    });

    testWidgets('an empty-string status also omits the subtitle',
        (tester) async {
      const round = SecurityRound(
        id: 'round-4',
        checkpoint: 'Reception',
        status: '',
      );
      await tester.pumpWidget(_wrap(const RoundTile(round: round)));

      final tile = tester.widget<ListTile>(find.byType(ListTile));
      expect(tile.subtitle, isNull);
    });

    testWidgets('labels an optimistic queued round as pending sync',
        (tester) async {
      const round = SecurityRound(
        id: 'round-pending',
        checkpoint: 'Main Gate',
        status: 'clear',
        localSyncStatus: 'pending',
      );
      await tester.pumpWidget(_wrap(const RoundTile(round: round)));

      expect(find.text('All clear • Pending sync'), findsOneWidget);
    });
  });

  group('IncidentTile', () {
    testWidgets('renders title, type • location subtitle and severity chip',
        (tester) async {
      const incident = SecurityIncident(
        id: 'inc-1',
        incidentType: 'Theft',
        severity: 'high',
        title: 'Stolen bike',
        location: 'Parking Lot',
      );
      await tester.pumpWidget(_wrap(const IncidentTile(incident: incident)));

      expect(find.text('Stolen bike'), findsOneWidget);
      expect(find.text('Theft • Parking Lot'), findsOneWidget);
      expect(find.text('High'), findsOneWidget);
      expect(find.byType(Chip), findsOneWidget);
      expect(find.byIcon(Icons.report), findsOneWidget);
    });

    for (final (severity, label) in const [
      ('low', 'Low'),
      ('medium', 'Medium'),
      ('high', 'High'),
      ('critical', 'Critical'),
    ]) {
      testWidgets('severity "$severity" chips as "$label"', (tester) async {
        final incident = SecurityIncident(
          id: 'inc-$severity',
          incidentType: 'Vandalism',
          severity: severity,
          title: 'Broken window',
        );
        await tester.pumpWidget(_wrap(IncidentTile(incident: incident)));

        expect(find.text(label), findsOneWidget);
      });
    }

    testWidgets('unknown severity is echoed verbatim in the chip',
        (tester) async {
      const incident = SecurityIncident(
        id: 'inc-x',
        incidentType: 'Other',
        severity: 'weird',
        title: 'Odd event',
      );
      await tester.pumpWidget(_wrap(const IncidentTile(incident: incident)));

      expect(find.text('weird'), findsOneWidget);
    });

    testWidgets('subtitle shows only the type when location is missing',
        (tester) async {
      const incident = SecurityIncident(
        id: 'inc-2',
        incidentType: 'Trespassing',
        severity: 'medium',
        title: 'Stranger on campus',
      );
      await tester.pumpWidget(_wrap(const IncidentTile(incident: incident)));

      expect(find.text('Trespassing'), findsOneWidget);
    });

    testWidgets('falls back to "Incident" title and omits an empty subtitle',
        (tester) async {
      const incident = SecurityIncident(
        id: 'inc-3',
        incidentType: '',
        severity: 'low',
        title: '',
        location: '',
      );
      await tester.pumpWidget(_wrap(const IncidentTile(incident: incident)));

      expect(find.text('Incident'), findsOneWidget);
      final tile = tester.widget<ListTile>(find.byType(ListTile));
      expect(tile.subtitle, isNull);
    });
  });

  group('SecurityEmptyState', () {
    testWidgets('renders the icon, title and subtitle', (tester) async {
      await tester.pumpWidget(
        _wrap(
          const SecurityEmptyState(
            icon: Icons.directions_walk,
            title: 'No rounds yet',
            subtitle: 'Tap "New Round" to log a patrol checkpoint.',
          ),
        ),
      );

      expect(find.byIcon(Icons.directions_walk), findsOneWidget);
      expect(find.text('No rounds yet'), findsOneWidget);
      expect(
        find.text('Tap "New Round" to log a patrol checkpoint.'),
        findsOneWidget,
      );
    });
  });
}
