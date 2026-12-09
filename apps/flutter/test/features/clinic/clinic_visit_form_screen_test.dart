import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/features/clinic/data/student_lookup_service.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_form_screen.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/clinic/data/student_directory_sync.dart';

import '../../helpers/fake_secure_storage.dart';

/// A real students.id UUID the fake lookup resolves to.
const kStudentUuid = '22222222-2222-4222-8222-222222222222';

/// Canned student lookup: any query resolves to one student with a real UUID,
/// so tests can drive the picker without network or a Drift database.
StudentLookupService _fakeLookup() => StudentLookupService.withDeps(
      searchApi: (query) async => {
        'success': true,
        'data': [
          {
            'id': kStudentUuid,
            'first_name': 'Ada',
            'last_name': 'Mwangi',
            'admission_number': 'ADM-001',
          },
        ],
      },
      isOnline: () => true,
      tenantId: () => 'tenant-1',
      cacheSearch: (_, __) async => const [],
      cacheWrite: (_, __) async {},
    );

/// Types a query into the student picker and selects the canned option,
/// binding the student UUID the save path requires.
Future<void> selectStudent(WidgetTester tester) async {
  await tester.enterText(find.byType(TextFormField).at(0), 'Ada');
  await tester.pumpAndSettle();
  await tester.tap(find.text('Ada Mwangi (ADM-001)').last);
  await tester.pumpAndSettle();
}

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
      clinicStudentDirectoryPrimeProvider.overrideWith((ref) async {}),
      studentLookupProvider.overrideWithValue(_fakeLookup()),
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
      expect(find.text('Student *'), findsOneWidget);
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

      expect(
        find.text('Search and select a student from the list'),
        findsOneWidget,
      );
      expect(find.text('Complaint is required'), findsOneWidget);
    });

    testWidgets(
        'free text in the student field without selecting an option '
        'blocks save (no UUID bound)', (tester) async {
      // Typing a name or admission number is NOT enough — only an actual
      // selection binds the student UUID the backend requires. Free text
      // previously produced a poison offline op that was silently evicted.
      await _pumpTallForm(tester);

      await tester.enterText(find.byType(TextFormField).at(0), 'Ada Mwangi');
      await tester.enterText(
        find.widgetWithText(TextFormField, 'Complaint *'),
        'Headache',
      );

      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      expect(
        find.text('Search and select a student from the list'),
        findsOneWidget,
      );
      // Save was blocked — still on the form.
      expect(find.text('Log Clinic Visit'), findsOneWidget);
    });

    testWidgets('editing the field after selecting unbinds the student',
        (tester) async {
      await _pumpTallForm(tester);

      await selectStudent(tester);
      // Now corrupt the bound text — the selection must be dropped.
      await tester.enterText(find.byType(TextFormField).at(0), 'Someone else');
      await tester.pumpAndSettle();

      await tester.enterText(
        find.widgetWithText(TextFormField, 'Complaint *'),
        'Headache',
      );
      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      expect(
        find.text('Search and select a student from the list'),
        findsOneWidget,
      );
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
    testWidgets(
        'rejects an out-of-range temperature even when required '
        'fields are valid', (tester) async {
      await _pumpTallForm(tester);

      await selectStudent(tester);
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
      expect(
        find.text('Search and select a student from the list'),
        findsNothing,
      );
      expect(find.text('Complaint is required'), findsNothing);
      expect(find.textContaining('between 25 and 45 °C'), findsOneWidget);
      // Save was blocked: we did not navigate away to the visits list.
      expect(find.text('Log Clinic Visit'), findsOneWidget);
    });

    testWidgets('rejects non-numeric temperature', (tester) async {
      await _pumpTallForm(tester);

      await selectStudent(tester);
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

    testWidgets('rejects clinic text beyond the sync DTO limit',
        (tester) async {
      await _pumpTallForm(tester);
      await selectStudent(tester);
      final tooLong = ''.padRight(2001, 'x');

      for (final label in ['Complaint *', 'Diagnosis', 'Treatment']) {
        await tester.enterText(
          find.widgetWithText(TextFormField, label),
          tooLong,
        );
        final valid = tester.state<FormState>(find.byType(Form)).validate();
        await tester.pump();

        expect(valid, isFalse, reason: '$label must not create a poison op');
        expect(find.text('Maximum 2000 characters'), findsOneWidget);
        await tester.enterText(
          find.widgetWithText(TextFormField, label),
          label == 'Complaint *' ? 'Headache' : '',
        );
      }
    });

    testWidgets('accepts clinic text at the exact sync DTO limit',
        (tester) async {
      await _pumpTallForm(tester);
      await selectStudent(tester);
      final boundary = ''.padRight(2000, 'x');
      for (final label in ['Complaint *', 'Diagnosis', 'Treatment']) {
        await tester.enterText(
          find.widgetWithText(TextFormField, label),
          boundary,
        );
      }

      expect(tester.state<FormState>(find.byType(Form)).validate(), isTrue);
    });
  });
}
