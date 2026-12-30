// Widget tests for SecurityRecentActivity:
//   - loading spinner while either provider is loading
//   - calm empty state when both today-rounds and incidents are empty
//   - combined round + incident rows (singular and plural labels)
//   - incidents row omitted when only rounds exist
//   - provider errors and unverified totals remain distinct from empty

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
// flutter_riverpod 3.x does not re-export the `Override` type from its main
// barrel; it lives in the `misc.dart` sub-library.
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:brightpath/features/security/data/security_api.dart';
import 'package:brightpath/features/security/models/security_incident.dart';
import 'package:brightpath/features/security/models/security_round.dart';
import 'package:brightpath/features/security/providers/security_providers.dart';
import 'package:brightpath/features/security/screens/security_recent_activity.dart';

const _round1 = SecurityRound(id: 'r1', checkpoint: 'Main Gate');
const _round2 = SecurityRound(id: 'r2', checkpoint: 'Reception');
const _incident1 = SecurityIncident(
  id: 'i1',
  incidentType: 'Theft',
  severity: 'high',
  title: 'Stolen bike',
);
const _incident2 = SecurityIncident(
  id: 'i2',
  incidentType: 'Vandalism',
  severity: 'low',
  title: 'Broken window',
);

TodayRoundsSummary _today(
  List<SecurityRound> rounds, {
  int? total,
  int pendingCount = 0,
  bool hasMore = false,
  bool serverTotalAvailable = true,
}) =>
    TodayRoundsSummary(
      rounds: rounds,
      total: total ?? rounds.length,
      pendingCount: pendingCount,
      hasMore: hasMore,
      serverTotalAvailable: serverTotalAvailable,
    );

Widget _build({
  required List<Override> overrides,
}) {
  return ProviderScope(
    overrides: overrides,
    child: const MaterialApp(
      home: Scaffold(body: SecurityRecentActivity()),
    ),
  );
}

void main() {
  testWidgets('shows a spinner while the rounds provider is loading',
      (tester) async {
    final never = Completer<TodayRoundsSummary>();
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith((ref) => never.future),
          incidentsProvider.overrideWith((ref) async => const []),
        ],
      ),
    );
    await tester.pump();

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });

  testWidgets('shows the calm empty state when both lists are empty',
      (tester) async {
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith((ref) async => _today(const [])),
          incidentsProvider.overrideWith((ref) async => const []),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.text('No rounds or incidents logged yet today.'),
      findsOneWidget,
    );
    expect(find.byIcon(Icons.shield_outlined), findsOneWidget);
  });

  testWidgets('renders plural round and incident rows when populated',
      (tester) async {
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith(
            (ref) async => _today(const [_round1, _round2]),
          ),
          incidentsProvider.overrideWith(
            (ref) async => const [_incident1, _incident2],
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('2 rounds today'), findsOneWidget);
    expect(find.text('2 incidents reported'), findsOneWidget);
    expect(find.byIcon(Icons.directions_walk), findsOneWidget);
    expect(find.byIcon(Icons.report), findsOneWidget);
  });

  testWidgets('uses singular labels for one round and one incident',
      (tester) async {
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith(
            (ref) async => _today(const [_round1]),
          ),
          incidentsProvider.overrideWith((ref) async => const [_incident1]),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('1 round today'), findsOneWidget);
    expect(find.text('1 incident reported'), findsOneWidget);
  });

  testWidgets('omits the incidents row when only rounds exist', (tester) async {
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith(
            (ref) async => _today(const [_round1]),
          ),
          incidentsProvider.overrideWith((ref) async => const []),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('1 round today'), findsOneWidget);
    expect(find.textContaining('reported'), findsNothing);
    expect(find.byIcon(Icons.report), findsNothing);
  });

  testWidgets('shows the incidents row even when rounds are empty',
      (tester) async {
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith((ref) async => _today(const [])),
          incidentsProvider.overrideWith((ref) async => const [_incident1]),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('0 rounds today'), findsOneWidget);
    expect(find.text('1 incident reported'), findsOneWidget);
  });

  testWidgets('uses the authoritative total instead of preview length',
      (tester) async {
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith(
            (ref) async => _today(
              const [_round1, _round2],
              total: 201,
              hasMore: true,
            ),
          ),
          incidentsProvider.overrideWith((ref) async => const []),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('201 rounds today'), findsOneWidget);
    expect(find.text('2 rounds today'), findsNothing);
  });

  testWidgets('provider errors render unavailable rather than empty',
      (tester) async {
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith(
            (ref) async => throw StateError('boom'),
          ),
          incidentsProvider.overrideWith(
            (ref) async => throw StateError('boom'),
          ),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Error'), findsOneWidget);
    expect(find.text('Check your connection and try again.'), findsOneWidget);
    expect(find.textContaining('No rounds or incidents'), findsNothing);
  });

  testWidgets('offline zero is distinct from a verified genuine zero',
      (tester) async {
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith(
            (ref) async => _today(
              const [],
              serverTotalAvailable: false,
            ),
          ),
          incidentsProvider.overrideWith((ref) async => const []),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('patrol total is unavailable'), findsOneWidget);
    expect(find.textContaining('No rounds or incidents'), findsNothing);
  });

  testWidgets('an unavailable round total does not hide real incidents',
      (tester) async {
    await tester.pumpWidget(
      _build(
        overrides: [
          todayRoundsProvider.overrideWith(
            (ref) async => _today(
              const [],
              serverTotalAvailable: false,
            ),
          ),
          incidentsProvider.overrideWith((ref) async => const [_incident1]),
        ],
      ),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('patrol total is unavailable'), findsOneWidget);
    expect(find.text('1 incident reported'), findsOneWidget);
  });
}
