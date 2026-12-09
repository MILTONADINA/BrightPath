// test/features/clinic/clinic_visit_form_screen_save_test.dart
//
// Save-path widget tests for ClinicVisitFormScreen, complementing the
// render/validation tests in clinic_visit_form_screen_test.dart: filling the
// required fields and tapping Save calls through the real
// ClinicVisitSaveService(ref) wiring (overridden providers), shows the right
// SnackBar, and navigates. Also covers the status dropdown, the return-to-
// class switch, the in-flight "Saving..." state and the pop-vs-go branches.

import 'package:brightpath/core/offline/native_offline_admission.dart';
import '../../helpers/offline_admission_fixtures.dart';
import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:cupertino_ui/cupertino_ui.dart'
    show GlobalCupertinoLocalizations;
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/clinic/data/student_directory_sync.dart';
import 'package:brightpath/features/clinic/data/student_lookup_service.dart';
import 'package:brightpath/features/clinic/screens/clinic_visit_form_screen.dart';

import '../../core/offline/sync_service_test_helpers.dart';
import '../../helpers/fake_api_clients.dart';
import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';

/// A real students.id UUID the fake lookup resolves to — the picker only
/// binds UUIDs, so the save body/offline op must carry exactly this.
const kStudentUuid = '22222222-2222-4222-8222-222222222222';

/// Canned student lookup so the picker works without network or a database.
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

/// Pumps the form on a tall surface inside a GoRouter + fully-faked
/// ProviderScope. When [startOnList] is true the form is *pushed* on top of
/// the visits list so `context.canPop()` is true (covers the pop branch).
Future<
    ({
      RecordingPostApiClient api,
      SyncQueueManager queue,
      GoRouter router,
    })> _pumpForm(
  WidgetTester tester, {
  required bool isOnline,
  bool startOnList = false,
  Locale locale = const Locale('en'),
}) async {
  await tester.binding.setSurfaceSize(const Size(800, 1600));
  addTearDown(() => tester.binding.setSurfaceSize(null));

  final api = RecordingPostApiClient();
  final queue = SyncQueueManager(
    storage: FakeSecureStorage(),
    lock: InMemorySyncQueueLock(),
  );
  await queue.init();

  final router = GoRouter(
    initialLocation: startOnList ? '/clinic/visits' : '/clinic/visit/new',
    routes: [
      GoRoute(
        path: '/clinic/visit/new',
        // Non-const on purpose: a const instance is built at compile time, so
        // the constructor line would never be counted as executed by lcov.
        builder: (_, __) => ClinicVisitFormScreen(key: UniqueKey()),
      ),
      GoRoute(
        path: '/clinic/visits',
        builder: (_, __) => const Scaffold(body: Text('visits-route')),
      ),
    ],
  );

  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        isOnlineProvider.overrideWithValue(isOnline),
        clinicStudentDirectoryPrimeProvider.overrideWith((ref) async {}),
        studentLookupProvider.overrideWithValue(_fakeLookup()),
        syncQueueProvider.overrideWithValue(queue),
        offlineQueueGateProvider.overrideWithValue(admitAllOfflineGate()),
        authProvider.overrideWith(
          () => FakeAuthNotifier(fakeUserId: 'clinic-visit-test-user'),
        ),
      ],
      child: MaterialApp.router(
        routerConfig: router,
        locale: locale,
        supportedLocales: const [Locale('en'), Locale('fr')],
        localizationsDelegates: const [
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
      ),
    ),
  );
  await tester.pumpAndSettle();

  if (startOnList) {
    router.push('/clinic/visit/new');
    await tester.pumpAndSettle();
  }

  return (api: api, queue: queue, router: router);
}

/// Field order in the form: 0 student picker, 1 complaint, 2 diagnosis,
/// 3 treatment, 4 temperature. The student is bound by typing a query into
/// the picker and SELECTING the resolved option — free text alone never
/// binds a UUID (that was the poison-op bug).
Future<void> _fillRequired(
  WidgetTester tester, {
  String complaint = 'Headache',
  String? temperature,
}) async {
  await tester.enterText(find.byType(TextFormField).at(0), 'Ada');
  await tester.pumpAndSettle();
  await tester.tap(find.text('Ada Mwangi (ADM-001)').last);
  await tester.pumpAndSettle();
  await tester.enterText(find.byType(TextFormField).at(1), complaint);
  if (temperature != null) {
    await tester.enterText(find.byType(TextFormField).at(4), temperature);
  }
}

void main() {
  group('ClinicVisitFormScreen — save (online)', () {
    testWidgets(
        'filling required fields and tapping save POSTs and shows the '
        'saved SnackBar', (tester) async {
      final ctx = await _pumpForm(tester, isOnline: true);

      await _fillRequired(tester, temperature: '37.5');
      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      expect(ctx.api.posts, hasLength(1));
      expect(ctx.api.posts.single.path, '/clinic-visits');
      final body = ctx.api.posts.single.data as Map<String, dynamic>;
      // The picker resolved the typed name to the student's UUID.
      expect(body['student_id'], kStudentUuid);
      expect(body['complaint'], 'Headache');
      expect(body['temperature'], 37.5);
      expect(body['status'], 'observation'); // dropdown default
      expect(body['return_to_class'], true); // switch default
      expect(ctx.queue.pendingCount, 0);

      expect(find.text('Clinic visit saved'), findsOneWidget);
      // canPop() is false at the root — falls back to go('/clinic/visits').
      expect(find.text('visits-route'), findsOneWidget);
    });

    testWidgets('French comma temperature round-trips as numeric 37.5',
        (tester) async {
      final ctx = await _pumpForm(
        tester,
        isOnline: true,
        locale: const Locale('fr'),
      );

      await _fillRequired(tester, temperature: '37,5');
      final field = tester.widget<TextFormField>(
        find.widgetWithText(TextFormField, 'Temperature (°C)'),
      );
      expect(field.controller!.text, '37,5');

      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      final body = ctx.api.posts.single.data as Map<String, dynamic>;
      expect(body['temperature'], 37.5);
      expect(find.text('Clinic visit saved'), findsOneWidget);
    });

    testWidgets('shows the Saving... spinner while the POST is in flight',
        (tester) async {
      final ctx = await _pumpForm(tester, isOnline: true);
      final gate = Completer<void>();
      ctx.api.gate = gate;

      await _fillRequired(tester);
      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pump();

      // In-flight: label flips, spinner shows, button is disabled.
      expect(find.text('Saving...'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      expect(
        tester
            .widget<FilledButton>(
              find.widgetWithText(FilledButton, 'Saving...'),
            )
            .onPressed,
        isNull,
      );

      gate.complete();
      await tester.pumpAndSettle();
      expect(find.text('Clinic visit saved'), findsOneWidget);
    });

    testWidgets('pops back when the form was pushed on top of the list',
        (tester) async {
      await _pumpForm(tester, isOnline: true, startOnList: true);
      expect(find.text('Log Clinic Visit'), findsOneWidget);

      await _fillRequired(tester);
      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      // canPop() was true → context.pop() back to the list.
      expect(find.text('visits-route'), findsOneWidget);
      expect(find.text('Log Clinic Visit'), findsNothing);
    });
  });

  group('ClinicVisitFormScreen — save (offline)', () {
    testWidgets('queues one op and shows the offline SnackBar', (tester) async {
      final ctx = await _pumpForm(tester, isOnline: false);

      await _fillRequired(tester, complaint: 'Fever');
      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      expect(ctx.api.posts, isEmpty);
      expect(ctx.queue.pendingCount, 1);
      final op = ctx.queue.pending.first;
      expect(op.table, 'clinic_visits');
      expect(op.tenantId, 'tenant-1');
      expect(op.data['complaint'], 'Fever');
      // The offline op only ever carries a picker-bound student UUID —
      // never free text (which would 400 on every replay and be evicted).
      expect(op.data['student_id'], kStudentUuid);

      expect(
        find.text('Saved offline — will sync when connected'),
        findsOneWidget,
      );
      expect(find.text('visits-route'), findsOneWidget);
    });
  });

  group('ClinicVisitFormScreen — controls', () {
    testWidgets('status dropdown selection is sent on save', (tester) async {
      final ctx = await _pumpForm(tester, isOnline: false);

      // Open the dropdown (shows the default) and pick "Discharged".
      await tester.tap(find.text('Under observation'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Discharged').last);
      await tester.pumpAndSettle();

      // Toggle "Return to class" off as well.
      await tester.tap(find.byType(SwitchListTile));
      await tester.pumpAndSettle();

      await _fillRequired(tester);
      await tester.tap(find.widgetWithText(FilledButton, 'Save Visit'));
      await tester.pumpAndSettle();

      final op = ctx.queue.pending.first;
      expect(op.data['status'], 'discharged');
      expect(op.data['return_to_class'], false);
    });
  });
}
