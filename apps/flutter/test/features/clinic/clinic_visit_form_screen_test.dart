import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_form_screen.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../helpers/fake_secure_storage.dart';

/// Wraps the form in a GoRouter so context.pop()/context.go() resolve, and a
/// ProviderScope with the providers the save path reads.
Widget _buildForm() {
  final fakeStorage = FakeSecureStorage();
  final router = GoRouter(
    initialLocation: '/clinic/visit/new',
    routes: [
      GoRoute(
        path: '/clinic/visit/new',
        builder: (_, __) => const ClinicVisitFormScreen(),
      ),
      GoRoute(
        path: '/clinic/visits',
        builder: (_, __) => const Scaffold(body: Text('visits')),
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
  group('ClinicVisitFormScreen', () {
    testWidgets('renders the required fields and save button', (tester) async {
      await _pumpTallForm(tester);

      expect(find.text('Log Clinic Visit'), findsOneWidget);
      expect(find.text('Student ID *'), findsOneWidget);
      expect(find.text('Complaint *'), findsOneWidget);
      expect(find.text('Status'), findsOneWidget);
      expect(find.text('Return to class'), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Save Visit'), findsOneWidget);
    });

    testWidgets('shows validation errors when required fields are empty',
        (tester) async {
      await _pumpTallForm(tester);

      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      expect(find.text('Student ID is required'), findsOneWidget);
      expect(find.text('Complaint is required'), findsOneWidget);
    });

    testWidgets('status dropdown defaults to "Under observation"',
        (tester) async {
      await _pumpTallForm(tester);

      expect(find.text('Under observation'), findsOneWidget);
    });

    // Regression for R18-09: an out-of-range temperature must be rejected at
    // the form so it can never be queued as a poison offline sync op (the
    // backend enforces @Min(25) @Max(45); offline the value would 400 forever
    // and silently lose the medical record). Even with the required fields
    // filled, an out-of-range temperature blocks save.
    testWidgets('rejects an out-of-range temperature even when required '
        'fields are valid', (tester) async {
      await _pumpTallForm(tester);

      await tester.enterText(
        find.widgetWithText(TextFormField, 'Student ID *'),
        'stu-123',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Complaint *'),
        'Headache',
      );
      // 98.6 is a Fahrenheit reading — outside the 25–45 °C backend bound.
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Temperature (°C)'),
        '98.6',
      );

      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      // The required-field validators pass, but the temperature guard fires.
      expect(find.text('Student ID is required'), findsNothing);
      expect(find.text('Complaint is required'), findsNothing);
      expect(find.textContaining('between 25 and 45 °C'), findsOneWidget);
      // Save was blocked: we did not navigate away to the visits list.
      expect(find.text('Log Clinic Visit'), findsOneWidget);
    });

    testWidgets('rejects non-numeric temperature', (tester) async {
      await _pumpTallForm(tester);

      await tester.enterText(
        find.widgetWithText(TextFormField, 'Student ID *'),
        'stu-123',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Complaint *'),
        'Headache',
      );
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Temperature (°C)'),
        'hot',
      );

      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      expect(find.text('Enter a number (°C)'), findsOneWidget);
      expect(find.text('Log Clinic Visit'), findsOneWidget);
    });
  });
}
