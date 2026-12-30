// FR-008 (BP-SECURITY-OPERATION-PRIVACY-001): while connectivity or the
// backend is unavailable every security screen pins the approved manual
// procedure and never reports evacuation, headcount, access control or a
// round as complete in any status, badge or summary.

import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/features/security/data/observation_operation.dart';
import 'package:brightpath/features/security/providers/round_providers.dart';
import 'package:brightpath/features/security/screens/round_progress_header.dart';
import 'package:brightpath/features/security/screens/todays_rounds_screen.dart';
import 'package:brightpath/features/security/screens/visitor_entry_copy.dart';
import 'package:brightpath/features/security/widgets/manual_procedure_panel.dart';
import 'package:brightpath/features/security/widgets/security_outage_panel.dart';
import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';

Widget _host(List<Override> overrides) => ProviderScope(
  overrides: overrides,
  child: const MaterialApp(home: Scaffold(body: SecurityOutagePanel())),
);

void main() {
  testWidgets('offline: the manual procedure panel is pinned', (tester) async {
    await tester.pumpWidget(_host([isOnlineProvider.overrideWithValue(false)]));
    expect(
      find.text(SecurityManualProcedureCopy.manualProcedure),
      findsOneWidget,
    );
  });

  testWidgets('backend unavailable: the panel is pinned while online', (
    tester,
  ) async {
    final container = ProviderContainer(
      overrides: [isOnlineProvider.overrideWithValue(true)],
    );
    addTearDown(container.dispose);
    container.read(securityBackendReachableProvider.notifier).report(false);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const MaterialApp(home: Scaffold(body: SecurityOutagePanel())),
      ),
    );
    expect(
      find.text(SecurityManualProcedureCopy.manualProcedure),
      findsOneWidget,
    );
  });

  testWidgets('online and reachable: nothing is pinned', (tester) async {
    await tester.pumpWidget(_host([isOnlineProvider.overrideWithValue(true)]));
    expect(find.text(SecurityManualProcedureCopy.title), findsNothing);
  });

  test('a backend 5xx or timeout marks the backend unreachable', () async {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final notifier = container.read(securityBackendReachableProvider.notifier);
    await expectLater(
      notifier.track<void>(
        () async => throw DioException(
          requestOptions: RequestOptions(path: '/x'),
          type: DioExceptionType.connectionTimeout,
        ),
      ),
      throwsA(isA<DioException>()),
    );
    expect(container.read(securityBackendReachableProvider), isFalse);
    await notifier.track(() async => 1);
    expect(container.read(securityBackendReachableProvider), isTrue);
  });

  test('copy gate: no feature-33 native string claims completion', () {
    final copy = [
      RoundsCopy.empty,
      RoundsCopy.loadFailed,
      RoundProgressCopy.unavailable,
      VisitorEntryCopy.notAccess,
      VisitorEntryCopy.recorded,
      VisitorEntryCopy.unavailable,
      VisitorEntryCopy.unconfigured,
      VisitorEntryCopy.onlineOnly,
      for (final o in ObservationSyncOutcome.values)
        observationOutcomeMessage(o),
    ];
    for (final text in copy) {
      expect(containsSecurityCompletionClaim(text), isFalse, reason: text);
    }
  });
}
