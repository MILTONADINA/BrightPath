import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/features/security/screens/round_form_screen.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';

/// Wraps the form in a GoRouter so context.pop()/context.go() resolve, and a
/// ProviderScope with the providers the save path reads.
Widget _buildForm() {
  final fakeStorage = FakeSecureStorage();
  final router = GoRouter(
    initialLocation: '/security/round/new',
    routes: [
      GoRoute(
        path: '/security/round/new',
        builder: (_, __) => const RoundFormScreen(),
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
      isOnlineProvider.overrideWithValue(false),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

// The form is taller than the default 800x600 test viewport, so the last
// ListView item (the Save button) would never be built. A tall surface lays
// out every field — including the button — so they are all findable.
Future<void> _pumpTallForm(WidgetTester tester) async {
  await tester.binding.setSurfaceSize(const Size(800, 1600));
  addTearDown(() => tester.binding.setSurfaceSize(null));
  await tester.pumpWidget(_buildForm());
  await tester.pumpAndSettle();
}

void main() {
  group('RoundFormScreen', () {
    testWidgets('renders the checkpoint field, status, notes and save button',
        (tester) async {
      await _pumpTallForm(tester);

      expect(find.text('Patrol Round'), findsOneWidget);
      expect(find.text('Checkpoint *'), findsOneWidget);
      expect(find.text('Status'), findsOneWidget);
      expect(find.text('Notes'), findsOneWidget);
      // Status segmented control shows both options.
      expect(find.text('All clear'), findsOneWidget);
      expect(find.text('Issue found'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Save Round'), findsOneWidget);
    });

    testWidgets('shows a validation error when checkpoint is empty',
        (tester) async {
      await _pumpTallForm(tester);

      await tester.tap(find.widgetWithText(FilledButton, 'Save Round'));
      await tester.pumpAndSettle();

      expect(find.text('Checkpoint is required'), findsOneWidget);
    });
  });
}
