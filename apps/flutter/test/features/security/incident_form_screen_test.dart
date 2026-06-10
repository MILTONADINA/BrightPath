import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/features/security/screens/incident_form_screen.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';

/// Wraps the incident form in a GoRouter + ProviderScope with the providers its
/// save path reads. Incidents are online-only, but the test only exercises
/// render + validation (no network), so an unreachable ApiClient is fine.
Widget _buildForm() {
  final fakeStorage = FakeSecureStorage();
  final router = GoRouter(
    initialLocation: '/security/incident/new',
    routes: [
      GoRoute(
        path: '/security/incident/new',
        builder: (_, __) => const IncidentFormScreen(),
      ),
      GoRoute(
        path: '/security/log',
        builder: (_, __) => const Scaffold(body: Text('log')),
      ),
    ],
  );
  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(ApiClient(storage: fakeStorage)),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

// The form is taller than the default 800x600 test viewport, so the last
// ListView item (the Report button) would never be built. A tall surface lays
// out every field — including the button — so they are all findable.
Future<void> _pumpTallForm(WidgetTester tester) async {
  // The incident form (6 fields incl. a multiline description + the button) is
  // taller than the default viewport; a generously tall surface lays out every
  // item — including the button at the bottom of the lazy list — so all are
  // built and findable.
  await tester.binding.setSurfaceSize(const Size(800, 3000));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  await tester.pumpWidget(_buildForm());
  await tester.pumpAndSettle();
}

void main() {
  group('IncidentFormScreen', () {
    testWidgets('renders the required fields and report button',
        (tester) async {
      await _pumpTallForm(tester);

      expect(find.text('Log Incident'), findsOneWidget);
      expect(find.text('Incident type *'), findsOneWidget);
      expect(find.text('Severity'), findsOneWidget);
      expect(find.text('Title *'), findsOneWidget);
      expect(find.text('Description *'), findsOneWidget);
      expect(find.text('Location *'), findsOneWidget);
      expect(
        find.widgetWithText(FilledButton, 'Report Incident'),
        findsOneWidget,
      );
    });

    testWidgets('shows validation errors when required fields are empty',
        (tester) async {
      await _pumpTallForm(tester);

      await tester.tap(find.widgetWithText(FilledButton, 'Report Incident'));
      await tester.pumpAndSettle();

      expect(find.text('Incident type is required'), findsOneWidget);
      expect(find.text('Title is required'), findsOneWidget);
      expect(find.text('Description is required'), findsOneWidget);
      expect(find.text('Location is required'), findsOneWidget);
    });

    testWidgets('severity dropdown defaults to "Low"', (tester) async {
      await _pumpTallForm(tester);

      expect(find.text('Low'), findsOneWidget);
    });
  });
}
